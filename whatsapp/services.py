import logging
from abc import ABC, abstractmethod

import requests as http_requests
from django.conf import settings

from .models import MensagemWhatsApp

logger = logging.getLogger(__name__)

META_API_VERSION = 'v21.0'
META_API_BASE = f'https://graph.facebook.com/{META_API_VERSION}'


class WhatsAppServiceBase(ABC):
    @abstractmethod
    def enviar_template(self, agenciado, proposta, dia_filmagem, template_sid, variaveis, enviado_por):
        raise NotImplementedError

    @abstractmethod
    def enviar_followup(self, agenciado, conversa):
        """Send follow-up message asking about schedule limitations."""
        raise NotImplementedError

    def enviar_para_lista(self, agenciados, proposta, dia_filmagem, template_sid, variaveis, enviado_por):
        resultados = {'enviados': 0, 'erros': [], 'sem_numero': []}
        for ag in agenciados:
            numero = self._get_numero_whatsapp(ag)
            if not numero:
                resultados['sem_numero'].append({
                    'agenciado_id': ag.id,
                    'nome': ag.nome_artistico or ag.nome_completo,
                })
                continue
            try:
                self.enviar_template(ag, proposta, dia_filmagem, template_sid, variaveis, enviado_por)
                resultados['enviados'] += 1
            except Exception as e:
                logger.exception("Erro ao enviar WhatsApp para agenciado %s", ag.id)
                resultados['erros'].append({
                    'agenciado_id': ag.id,
                    'nome': ag.nome_artistico or ag.nome_completo,
                    'erro': 'Falha no envio da mensagem.',
                })
        return resultados

    @staticmethod
    def _get_numero_whatsapp(agenciado):
        """Build whatsapp:+<code><number> from the agenciado fields."""
        numero = agenciado.whatsapp or agenciado.telemovel
        if not numero:
            return None
        numero = numero.strip().replace(' ', '')
        if numero.startswith('+'):
            return f"whatsapp:{numero}"
        codigo = (agenciado.whatsapp_codigo if agenciado.whatsapp else agenciado.telemovel_codigo) or '+351'
        codigo = codigo.strip()
        if not codigo.startswith('+'):
            codigo = f"+{codigo}"
        return f"whatsapp:{codigo}{numero}"


class WhatsAppService(WhatsAppServiceBase):
    """Send messages via Meta WhatsApp Cloud API.

    Required settings (from environment):
        WHATSAPP_API_TOKEN
        WHATSAPP_PHONE_NUMBER_ID
    """

    def _send_meta_request(self, payload):
        """Send a request to the Meta WhatsApp Cloud API.

        Returns the parsed JSON response or raises on failure.
        """
        phone_number_id = settings.WHATSAPP_PHONE_NUMBER_ID
        token = settings.WHATSAPP_API_TOKEN

        if not phone_number_id or not token:
            raise ValueError(
                "WHATSAPP_PHONE_NUMBER_ID and WHATSAPP_API_TOKEN must be configured."
            )

        url = f'{META_API_BASE}/{phone_number_id}/messages'
        headers = {
            'Authorization': f'Bearer {token}',
            'Content-Type': 'application/json',
        }

        response = http_requests.post(url, json=payload, headers=headers, timeout=30)

        if response.status_code >= 400:
            error_data = {}
            try:
                error_data = response.json()
            except Exception:
                pass
            error_msg = (
                error_data.get('error', {}).get('message')
                or response.text[:200]
            )
            logger.error(
                "Meta API error %s: %s", response.status_code, error_msg,
            )
            raise Exception(f"Meta API error {response.status_code}: {error_msg}")

        return response.json()

    @staticmethod
    def _format_phone_number(whatsapp_number):
        """Convert 'whatsapp:+351XXXXXXXXX' to '351XXXXXXXXX' (Meta format)."""
        raw = whatsapp_number.replace('whatsapp:', '').replace('+', '').strip()
        return raw

    def enviar_template(self, agenciado, proposta, dia_filmagem, template_sid, variaveis, enviado_por):
        """Send a template message via Meta WhatsApp Cloud API."""
        numero_whatsapp = self._get_numero_whatsapp(agenciado)
        if not numero_whatsapp:
            raise ValueError(f"Agenciado {agenciado.id} sem numero WhatsApp")

        to_number = self._format_phone_number(numero_whatsapp)

        # Build template components from variaveis dict
        # variaveis is a dict like {'1': 'value1', '2': 'value2', ...}
        parameters = []
        if isinstance(variaveis, dict):
            # Sort digit keys numerically, non-digit keys alphabetically after
            for key in sorted(variaveis.keys(), key=lambda k: (0, int(k)) if k.isdigit() else (1, k)):
                parameters.append({
                    'type': 'text',
                    'text': str(variaveis[key]),
                })
        elif isinstance(variaveis, list):
            for val in variaveis:
                parameters.append({
                    'type': 'text',
                    'text': str(val),
                })

        template_payload = {
            'name': template_sid,
            'language': {'code': 'pt_PT'},
        }
        if parameters:
            template_payload['components'] = [{
                'type': 'body',
                'parameters': parameters,
            }]

        payload = {
            'messaging_product': 'whatsapp',
            'to': to_number,
            'type': 'template',
            'template': template_payload,
        }

        # Create DB record first
        mensagem = MensagemWhatsApp.objects.create(
            tenant=agenciado.tenant if hasattr(agenciado, 'tenant') else enviado_por.profile.tenant,
            agenciado=agenciado,
            proposta=proposta,
            dia_filmagem=dia_filmagem,
            numero_destino=numero_whatsapp,
            template_sid=template_sid,
            estado='enviada',
            dados_enviados=variaveis or {},
            enviada_por=enviado_por,
            modo_envio='api',
        )

        try:
            result = self._send_meta_request(payload)
            meta_message_id = result.get('messages', [{}])[0].get('id', '')
            mensagem.twilio_message_sid = meta_message_id
            mensagem.save(update_fields=['twilio_message_sid'])
            logger.info("WhatsApp template sent, message_id=%s", meta_message_id)
            return meta_message_id
        except Exception as e:
            mensagem.estado = 'erro'
            mensagem.erro_detalhe = str(e)[:500]
            mensagem.save(update_fields=['estado', 'erro_detalhe'])
            raise

    def enviar_followup(self, agenciado, conversa):
        """Send a follow-up text message asking about schedule limitations."""
        numero_whatsapp = self._get_numero_whatsapp(agenciado)
        if not numero_whatsapp:
            logger.warning("Follow-up: agenciado %s sem numero WhatsApp", agenciado.id)
            return

        to_number = self._format_phone_number(numero_whatsapp)
        data_str = conversa.data_filmagem or ''

        payload = {
            'messaging_product': 'whatsapp',
            'to': to_number,
            'type': 'text',
            'text': {
                'body': f'Qual a limitacao de horario no dia {data_str}?',
            },
        }

        try:
            result = self._send_meta_request(payload)
            meta_message_id = result.get('messages', [{}])[0].get('id', '')
            conversa.estado = 'aguarda_followup'
            conversa.save(update_fields=['estado'])
            logger.info("WhatsApp follow-up sent, message_id=%s", meta_message_id)
        except Exception as e:
            logger.error("Erro ao enviar follow-up para agenciado %s: %s", agenciado.id, e)
            raise


def get_whatsapp_service():
    """Factory — retorna a implementacao ativa do servico WhatsApp."""
    return WhatsAppService()
