import hashlib
import hmac
import json
import logging
import re
import threading
from decimal import Decimal

import requests as http_requests
from django.conf import settings as django_settings
from django.http import HttpResponse
from django.views.decorators.csrf import csrf_exempt
from rest_framework import status
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated, IsAdminUser
from rest_framework.response import Response

from proposals.models import PropostaFig, DiaFilmagem, AgenciadoDia
from talents.models import UserInfo
from .models import MensagemWhatsApp, ConversaWhatsApp, ModeloMensagem, WebhookConfig, TemplateWhatsApp
from .serializers import ModeloMensagemSerializer, WebhookConfigSerializer, TemplateWhatsAppSerializer
from .services import get_whatsapp_service

logger = logging.getLogger(__name__)


# ─── Variable resolution ─────────────────────────────────────────────────────

AUTO_VARIAVEIS = {'nome', 'projeto', 'cachet', 'trabalhos', 'variavel', 'data_filmagem', 'produtora'}


def _resolver_variaveis(texto, agenciado, proposta, dia_filmagem, variaveis_manuais=None):
    """Replace {{variaveis}} in text with actual values for the given agenciado."""
    if not texto:
        return texto

    valores = _get_valores_agenciado(agenciado, proposta, dia_filmagem)

    if variaveis_manuais:
        valores.update(variaveis_manuais)

    def replace_var(match):
        key = match.group(1).strip()
        return valores.get(key, match.group(0))

    return re.sub(r'\{\{(\w+)\}\}', replace_var, texto)


def _get_valores_agenciado(agenciado, proposta, dia_filmagem):
    """Build a dict of variable values for a given agenciado."""
    nome = agenciado.nome_artistico or agenciado.nome_completo or ''

    # Build trabalhos list from AgenciadoDia entries
    trabalhos_list = []
    total_cachet = Decimal('0')
    try:
        agenciado_dias = AgenciadoDia.objects.filter(
            dia_filmagem=dia_filmagem,
            user_info=agenciado,
        )
        for ad in agenciado_dias:
            cachet = ad.cachet_agenciado or Decimal('0')
            total_cachet += cachet
            estado_label = ad.get_estado_display() if hasattr(ad, 'get_estado_display') else ad.estado
            trabalhos_list.append(f"{estado_label}: {cachet:,.2f} EUR".replace(',', '.'))
    except Exception:
        pass

    if not trabalhos_list and dia_filmagem.cachet_agenciado:
        total_cachet = Decimal(str(dia_filmagem.cachet_agenciado))
        trabalhos_list.append(f"Cachet: {total_cachet:,.2f} EUR".replace(',', '.'))

    trabalhos_str = ' | '.join(trabalhos_list) if trabalhos_list else ''

    data_str = ''
    if dia_filmagem.data_filmagem:
        try:
            data_str = dia_filmagem.data_filmagem.strftime('%d/%m/%Y')
        except (AttributeError, ValueError):
            data_str = str(dia_filmagem.data_filmagem)

    variavel_str = ''
    try:
        agenciado_dia = AgenciadoDia.objects.filter(
            dia_filmagem=dia_filmagem,
            user_info=agenciado,
        ).first()
        if agenciado_dia:
            variavel_str = agenciado_dia.get_estado_display() if hasattr(agenciado_dia, 'get_estado_display') else agenciado_dia.estado
    except Exception:
        pass

    return {
        'nome': nome,
        'projeto': proposta.nome or '',
        'cachet': f"{total_cachet:,.2f} EUR".replace(',', '.') if total_cachet else '',
        'trabalhos': trabalhos_str,
        'variavel': variavel_str,
        'data_filmagem': data_str,
        'produtora': proposta.produtora or '',
    }


def _dispatch_webhook(tenant, proposta, dia_filmagem, agenciados_enviados, template_nome='', tipo='Api oficial', mensagens_por_agenciado=None):
    """Send webhook notification in background thread (enriched payload)."""
    try:
        config = WebhookConfig.objects.get(tenant=tenant, ativo=True)
    except WebhookConfig.DoesNotExist:
        return

    if not config.url:
        return

    data_str = ''
    semana = ''
    retorno_str = ''
    if dia_filmagem.data_filmagem:
        data_str = dia_filmagem.data_filmagem.strftime('%d/%m/%Y')
        semana = DIAS_SEMANA.get(dia_filmagem.data_filmagem.weekday(), '')
    if dia_filmagem.data_retorno:
        retorno_str = dia_filmagem.data_retorno.strftime('%d/%m/%Y')

    talents_data = []
    for ag in agenciados_enviados:
        ad = AgenciadoDia.objects.filter(dia_filmagem=dia_filmagem, user_info=ag).first()
        cachet_val = float(ad.cachet_agenciado or 0) if ad else float(dia_filmagem.cachet_agenciado or 0)
        cachet_fmt = f"{cachet_val:.2f} €"
        nome = ag.nome_artistico or ag.nome_completo or ''
        phone = ag.telemovel or ''
        whatsapp_num = ag.whatsapp or ag.telemovel or ''
        msg_text = (mensagens_por_agenciado or {}).get(ag.id, '')

        talents_data.append({
            'talent_id': str(ag.id),
            'name': nome,
            'phone': phone,
            'whatsapp': whatsapp_num,
            'variable': [],
            'cachet': cachet_val,
            'message': msg_text,
            'template_variables': {
                'nome': nome,
                'projeto': proposta.nome or '',
                'cachet': cachet_fmt,
                'variavel': '',
                'trabalhos': cachet_fmt,
                'data': data_str,
                'semana': semana,
                'data_retorno': retorno_str,
            },
            'template_variables_array': [
                nome,
                proposta.nome or '',
                data_str,
                semana,
                cachet_fmt,
                retorno_str,
            ],
        })

    payload = {
        'proposal_id': str(proposta.id),
        'proposal_name': proposta.nome or '',
        'proposal_type': getattr(proposta, 'tipo_proposta', 'figuracao'),
        'production_company': proposta.produtora or '',
        'tipo': tipo,
        'projeto_id': SUPABASE_PROJECT_ID,
        'info': proposta.descricao or '',
        'meta_template_name': template_nome,
        'talents': talents_data,
    }

    def _send():
        try:
            http_requests.post(config.url, json=payload, timeout=10)
        except Exception as e:
            logger.warning('Webhook dispatch failed: %s', e)

    thread = threading.Thread(target=_send, daemon=True)
    thread.start()


# ─── Synapx Webhook ──────────────────────────────────────────────────────────

SYNAPX_WEBHOOK_URL = django_settings.SYNAPX_WEBHOOK_URL
SUPABASE_PROJECT_ID = getattr(django_settings, 'SUPABASE_PROJECT_ID', '')

DIAS_SEMANA = {0: 'segunda', 1: 'terça', 2: 'quarta', 3: 'quinta', 4: 'sexta', 5: 'sábado', 6: 'domingo'}


def _dispatch_webhook_synapx(proposta, dia, template_nome, mensagem_texto, agenciados_userinfo, enviado_por):
    """Build and POST payload to Synapx webhook."""

    talents = []
    for ag in agenciados_userinfo:
        semana = DIAS_SEMANA.get(dia.data_filmagem.weekday(), '') if dia.data_filmagem else ''
        # Use per-talent cachet from AgenciadoDia, fallback to day-level cachet
        ad = AgenciadoDia.objects.filter(dia_filmagem=dia, user_info=ag).first()
        cachet = float(ad.cachet_agenciado or 0) if ad and ad.cachet_agenciado else float(dia.cachet_agenciado or 0)
        cachet_fmt = f"{cachet:.2f} €"
        data_str = dia.data_filmagem.strftime("%d/%m/%Y") if dia.data_filmagem else ""
        retorno_str = dia.data_retorno.strftime("%d/%m/%Y") if dia.data_retorno else ""
        nome = ag.nome_artistico or ag.nome_completo or ""

        talents.append({
            "talent_id": str(ag.id),
            "name": nome,
            "phone": ag.telemovel or "",
            "whatsapp": ag.whatsapp or ag.telemovel or "",
            "variable": [],
            "cachet": cachet,
            "message": mensagem_texto,
            "template_variables": {
                "nome": nome,
                "projeto": proposta.nome or "",
                "cachet": cachet_fmt,
                "variavel": "",
                "trabalhos": cachet_fmt,
                "data": data_str,
                "semana": semana,
                "data_retorno": retorno_str,
            },
            "template_variables_array": [
                nome,
                proposta.nome or "",
                data_str,
                semana,
                cachet_fmt,
                retorno_str,
            ],
        })

    data_str = dia.data_filmagem.strftime("%d/%m/%Y") if dia.data_filmagem else ""
    dia_semana = DIAS_SEMANA.get(dia.data_filmagem.weekday(), '') if dia.data_filmagem else ''
    retorno_str = dia.data_retorno.strftime("%d/%m/%Y") if dia.data_retorno else ""

    payload = {
        "proposal_id": str(proposta.id),
        "proposal_name": proposta.nome or "",
        "proposal_type": getattr(proposta, 'tipo_proposta', 'figuracao'),
        "production_company": proposta.produtora or "",
        "tipo": "Api oficial",
        "projeto_id": SUPABASE_PROJECT_ID,
        "data_filmagem": data_str,
        "dia_semana": dia_semana,
        "data_retorno": retorno_str,
        "dia_filmagem_id": str(dia.id),
        "info": "",
        "meta_template_name": template_nome,
        "talents": talents,
    }

    def _send():
        try:
            resp = http_requests.post(SYNAPX_WEBHOOK_URL, json=payload, timeout=30)
            resp.raise_for_status()
            logger.info("Synapx webhook dispatched: %s talents", len(talents))
        except Exception as e:
            logger.error("Synapx webhook failed: %s", e)

    thread = threading.Thread(target=_send, daemon=True)
    thread.start()
    return payload


# ─── Templates WhatsApp CRUD ─────────────────────────────────────────────────

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def templates_list_create(request):
    """List or create Meta WhatsApp templates."""
    if request.method == 'GET':
        qs = TemplateWhatsApp.objects.all()
        ativo = request.query_params.get('ativo')
        if ativo is not None:
            qs = qs.filter(ativo=ativo.lower() in ('true', '1'))
        serializer = TemplateWhatsAppSerializer(qs, many=True)
        return Response(serializer.data)

    if not request.user.is_staff:
        return Response({'erro': 'Apenas administradores podem criar templates.'}, status=status.HTTP_403_FORBIDDEN)
    serializer = TemplateWhatsAppSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save(criado_por=request.user)
    return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(['GET', 'PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def templates_detail(request, pk):
    """Get, update, or delete a Meta WhatsApp template."""
    try:
        template = TemplateWhatsApp.objects.get(pk=pk)
    except TemplateWhatsApp.DoesNotExist:
        return Response({'erro': 'Template não encontrado.'}, status=status.HTTP_404_NOT_FOUND)

    if request.method == 'GET':
        return Response(TemplateWhatsAppSerializer(template).data)

    if not request.user.is_staff:
        return Response({'erro': 'Apenas administradores podem modificar templates.'}, status=status.HTTP_403_FORBIDDEN)

    if request.method == 'DELETE':
        template.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    serializer = TemplateWhatsAppSerializer(template, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)


# ─── Modelos de Mensagem CRUD ────────────────────────────────────────────────

@api_view(['GET', 'POST'])
@permission_classes([IsAuthenticated])
def modelos_list_create(request):
    """List or create message templates."""
    tenant = request.user.profile.tenant

    if request.method == 'GET':
        modelos = ModeloMensagem.objects.filter(tenant=tenant)
        serializer = ModeloMensagemSerializer(modelos, many=True)
        return Response(serializer.data)

    serializer = ModeloMensagemSerializer(data=request.data)
    serializer.is_valid(raise_exception=True)
    serializer.save(tenant=tenant)
    return Response(serializer.data, status=status.HTTP_201_CREATED)


@api_view(['GET', 'PATCH', 'DELETE'])
@permission_classes([IsAuthenticated])
def modelos_detail(request, pk):
    """Get, update, or delete a message template."""
    tenant = request.user.profile.tenant
    try:
        modelo = ModeloMensagem.objects.get(pk=pk, tenant=tenant)
    except ModeloMensagem.DoesNotExist:
        return Response({'erro': 'Modelo nao encontrado.'}, status=status.HTTP_404_NOT_FOUND)

    if request.method == 'GET':
        serializer = ModeloMensagemSerializer(modelo)
        return Response(serializer.data)

    if request.method == 'DELETE':
        modelo.delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    serializer = ModeloMensagemSerializer(modelo, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)


# ─── Webhook Config ──────────────────────────────────────────────────────────

@api_view(['GET', 'PUT'])
@permission_classes([IsAuthenticated])
def webhook_config(request):
    """Get or update webhook configuration."""
    tenant = request.user.profile.tenant
    config, _ = WebhookConfig.objects.get_or_create(tenant=tenant)

    if request.method == 'GET':
        serializer = WebhookConfigSerializer(config)
        return Response(serializer.data)

    serializer = WebhookConfigSerializer(config, data=request.data, partial=True)
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return Response(serializer.data)


# ─── Variaveis disponiveis ───────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def variaveis_disponiveis(request):
    """Return available template variables with example values."""
    tenant = request.user.profile.tenant
    proposta_id = request.query_params.get('proposta_id')
    dia_filmagem_id = request.query_params.get('dia_filmagem_id')

    if not proposta_id or not dia_filmagem_id:
        return Response(
            {'erro': 'proposta_id e dia_filmagem_id sao obrigatorios.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    try:
        proposta = PropostaFig.objects.get(id=proposta_id, tenant=tenant)
    except PropostaFig.DoesNotExist:
        return Response({'erro': 'Proposta nao encontrada.'}, status=status.HTTP_404_NOT_FOUND)

    try:
        dia = DiaFilmagem.objects.get(id=dia_filmagem_id, proposta=proposta)
    except DiaFilmagem.DoesNotExist:
        return Response({'erro': 'Dia de filmagem nao encontrado.'}, status=status.HTTP_404_NOT_FOUND)

    # Get first agenciado as example
    emails_raw = dia.agenciados_pre_selecao or ''
    emails = [e.strip() for e in emails_raw.split(',') if e.strip()]
    exemplo_ag = None
    if emails:
        exemplo_ag = UserInfo.objects.filter(tenant=tenant, email__in=emails).first()

    if exemplo_ag:
        valores = _get_valores_agenciado(exemplo_ag, proposta, dia)
    else:
        valores = {
            'nome': 'Nome Exemplo',
            'projeto': proposta.nome or '',
            'cachet': '',
            'trabalhos': '',
            'variavel': '',
            'data_filmagem': str(dia.data_filmagem or ''),
            'produtora': proposta.produtora or '',
        }

    variaveis = [
        {'key': 'nome', 'label': 'Nome do Talento', 'exemplo': valores.get('nome', '')},
        {'key': 'projeto', 'label': 'Nome do Projeto', 'exemplo': valores.get('projeto', '')},
        {'key': 'trabalhos', 'label': 'Lista de Trabalhos', 'exemplo': valores.get('trabalhos', '')},
        {'key': 'cachet', 'label': 'Total de Cachet', 'exemplo': valores.get('cachet', '')},
        {'key': 'data_filmagem', 'label': 'Data de Filmagem', 'exemplo': valores.get('data_filmagem', '')},
        {'key': 'produtora', 'label': 'Produtora', 'exemplo': valores.get('produtora', '')},
        {'key': 'variavel', 'label': 'Funcao/Variavel', 'exemplo': valores.get('variavel', '')},
    ]

    return Response({'variaveis': variaveis})


# ─── Enviar WhatsApp ──────────────────────────────────────────────────────────

@api_view(['POST'])
@permission_classes([IsAuthenticated])
def enviar_dia(request):
    """Send WhatsApp template to pre-selected talents of a filming day."""
    proposta_id = request.data.get('proposta_id')
    dia_filmagem_id = request.data.get('dia_filmagem_id')
    template_sid = request.data.get('template_sid', '')
    variaveis = request.data.get('variaveis', {})

    # New fields
    modo_envio = request.data.get('modo_envio', 'livre')
    modelo_id = request.data.get('modelo_id')
    texto_mensagem = request.data.get('texto_mensagem', '')
    grupo_destinatarios = request.data.get('grupo_destinatarios', 'pre_selecao')
    variaveis_manuais = request.data.get('variaveis_manuais', {})

    # Synapx fields
    template_nome = request.data.get('template_nome', '')
    mensagem_synapx = request.data.get('mensagem', '')
    data_retorno_str = request.data.get('data_retorno', '')

    if not all([proposta_id, dia_filmagem_id]):
        return Response(
            {'erro': 'proposta_id e dia_filmagem_id sao obrigatorios.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    # Backward compatibility: old callers must provide template_sid or texto_mensagem or template_nome
    if not texto_mensagem and not template_sid and not template_nome:
        return Response(
            {'erro': 'template_sid, texto_mensagem ou template_nome e obrigatorio.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    tenant = request.user.profile.tenant
    try:
        proposta = PropostaFig.objects.get(id=proposta_id, tenant=tenant)
    except PropostaFig.DoesNotExist:
        return Response({'erro': 'Proposta nao encontrada.'}, status=status.HTTP_404_NOT_FOUND)

    try:
        dia = DiaFilmagem.objects.get(id=dia_filmagem_id, proposta=proposta)
    except DiaFilmagem.DoesNotExist:
        return Response({'erro': 'Dia de filmagem nao encontrado.'}, status=status.HTTP_404_NOT_FOUND)

    # ── Synapx path: if template_nome is provided, use AgenciadoDia FK approach ──
    if template_nome:
        from datetime import date as _date

        # Update data_retorno if provided
        if data_retorno_str:
            try:
                dia.data_retorno = _date.fromisoformat(data_retorno_str)
                dia.save(update_fields=['data_retorno'])
            except (ValueError, TypeError):
                pass

        # Get agenciados: try AgenciadoDia FK first, fallback to email text field
        estado_filter = 'escolhido' if grupo_destinatarios == 'escolhidos' else 'pre_selecao'
        agenciado_dias = AgenciadoDia.objects.filter(
            dia_filmagem=dia,
            estado=estado_filter,
        ).select_related('user_info')

        agenciados_list = []
        if agenciado_dias.exists():
            agenciados_list = [ad.user_info for ad in agenciado_dias]
        else:
            # Fallback: load from legacy email text field
            if grupo_destinatarios == 'escolhidos':
                emails_raw = dia.agenciados_escolhidos or ''
            else:
                emails_raw = dia.agenciados_pre_selecao or ''
            emails = [e.strip() for e in emails_raw.split(',') if e.strip()]
            if emails:
                agenciados_list = list(UserInfo.objects.filter(tenant=tenant, email__in=emails))

        grupo_label = 'escolhidos' if grupo_destinatarios == 'escolhidos' else 'pré-seleção'
        if not agenciados_list:
            return Response(
                {'erro': f'Nenhum agenciado em {grupo_label} neste dia.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        com_numero = []
        sem_numero = []

        for ag in agenciados_list:
            numero = ag.whatsapp or ag.telemovel
            if numero and numero.strip():
                com_numero.append(ag)
            else:
                sem_numero.append({
                    'agenciado_id': ag.id,
                    'nome': ag.nome_artistico or ag.nome_completo or '',
                })

        # Create MensagemWhatsApp records for those with numbers
        mensagens_criadas = []
        for ag in com_numero:
            numero = (ag.whatsapp or ag.telemovel or '').strip().replace(' ', '')
            codigo = (ag.whatsapp_codigo if ag.whatsapp else ag.telemovel_codigo) or '+351'
            codigo = codigo.strip()
            if not codigo.startswith('+'):
                codigo = f'+{codigo}'
            numero_completo = f'whatsapp:{codigo}{numero}'

            msg = MensagemWhatsApp.objects.create(
                tenant=tenant,
                agenciado=ag,
                proposta=proposta,
                dia_filmagem=dia,
                numero_destino=numero_completo,
                template_sid=template_nome,
                estado='enviada',
                dados_enviados={},
                enviada_por=request.user,
                modo_envio='api',
                texto_enviado=mensagem_synapx,
                grupo_destinatarios='pre_selecao',
            )
            mensagens_criadas.append((ag, msg))

        # Dispatch to Synapx webhook
        if com_numero:
            _dispatch_webhook_synapx(
                proposta, dia, template_nome, mensagem_synapx,
                com_numero, request.user,
            )

            # Create ConversaWhatsApp with 'sem_resposta' for each agenciado
            for ag, msg in mensagens_criadas:
                conv, criada = ConversaWhatsApp.objects.get_or_create(
                    agenciado=ag,
                    proposta=proposta,
                    dia_filmagem=dia,
                    defaults={
                        'tenant': tenant,
                        'mensagem_original': msg,
                        'estado': 'aguarda_botao',
                        'status': 'sem_resposta',
                    },
                )
                # If record already exists but has no real response yet, keep as is
                # Never overwrite a real response (disponivel/indisponivel/disponivel_parcial)
                
            # Disparar também o webhook interno cadastrado no painel do administrador
            _dispatch_webhook(tenant, proposta, dia, com_numero, template_nome=template_nome)

        return Response({
            'enviados': len(com_numero),
            'erros': [],
            'sem_numero': sem_numero,
            'total_pre_selecao': len(agenciados_list),
            'total_encontrados': len(agenciados_list),
        })

    # Select email list based on grupo_destinatarios
    if grupo_destinatarios == 'escolhidos':
        emails_raw = dia.agenciados_escolhidos or ''
    else:
        emails_raw = dia.agenciados_pre_selecao or ''
    emails = [e.strip() for e in emails_raw.split(',') if e.strip()]

    if not emails:
        label = 'escolhidos pelo cliente' if grupo_destinatarios == 'escolhidos' else 'pre-selecao'
        return Response(
            {'erro': f'Nenhum agenciado em {label} neste dia.'},
            status=status.HTTP_400_BAD_REQUEST,
        )

    agenciados = list(UserInfo.objects.filter(tenant=tenant, email__in=emails))

    # Resolve modelo
    modelo = None
    if modelo_id:
        try:
            modelo = ModeloMensagem.objects.get(pk=modelo_id, tenant=tenant)
        except ModeloMensagem.DoesNotExist:
            pass

    # If new-style call (texto_mensagem provided), create MensagemWhatsApp records directly
    if texto_mensagem:
        enviados = 0
        erros = []
        sem_numero = []
        agenciados_enviados = []

        # If api mode, get the service for sending via Meta
        service = get_whatsapp_service() if modo_envio == 'api' else None

        for ag in agenciados:
            numero = ag.whatsapp or ag.telemovel
            if not numero:
                sem_numero.append({'agenciado_id': ag.id, 'nome': ag.nome_artistico or ag.nome_completo or ''})
                continue

            numero = numero.strip().replace(' ', '')
            codigo = (ag.whatsapp_codigo if ag.whatsapp else ag.telemovel_codigo) or '+351'
            codigo = codigo.strip()
            if not codigo.startswith('+'):
                codigo = f'+{codigo}'
            numero_completo = f'whatsapp:{codigo}{numero}'

            texto_final = _resolver_variaveis(texto_mensagem, ag, proposta, dia, variaveis_manuais)

            try:
                # Create DB record first (before API call) to avoid data loss
                mensagem = MensagemWhatsApp.objects.create(
                    tenant=tenant,
                    agenciado=ag,
                    proposta=proposta,
                    dia_filmagem=dia,
                    numero_destino=numero_completo,
                    template_sid=template_sid,
                    estado='enviada',
                    dados_enviados=variaveis,
                    enviada_por=request.user,
                    modo_envio=modo_envio,
                    modelo_usado=modelo,
                    texto_enviado=texto_final,
                    grupo_destinatarios=grupo_destinatarios,
                )

                if modo_envio == 'api' and service:
                    # Send via Meta WhatsApp Cloud API
                    to_number = numero_completo.replace('whatsapp:', '').replace('+', '').strip()
                    payload = {
                        'messaging_product': 'whatsapp',
                        'to': to_number,
                        'type': 'text',
                        'text': {'body': texto_final},
                    }
                    try:
                        result = service._send_meta_request(payload)
                        meta_message_id = result.get('messages', [{}])[0].get('id', '')
                        mensagem.twilio_message_sid = meta_message_id
                        mensagem.save(update_fields=['twilio_message_sid'])
                    except Exception as e:
                        mensagem.estado = 'erro'
                        mensagem.erro_detalhe = str(e)[:500]
                        mensagem.save(update_fields=['estado', 'erro_detalhe'])
                        raise

                enviados += 1
                agenciados_enviados.append(ag)
            except Exception as e:
                logger.error("Erro ao enviar WhatsApp para agenciado %s: %s", ag.id, e)
                erros.append({
                    'agenciado_id': ag.id,
                    'nome': ag.nome_artistico or ag.nome_completo or '',
                    'erro': 'Falha no envio da mensagem.',
                })

        # Dispatch webhook in background (Modo Livre = tipo qr_Code with message text)
        if agenciados_enviados:
            # Build per-talent resolved messages
            msgs_map = {}
            for ag in agenciados_enviados:
                msgs_map[ag.id] = _resolver_variaveis(texto_mensagem, ag, proposta, dia, variaveis_manuais)
            _dispatch_webhook(tenant, proposta, dia, agenciados_enviados, tipo='qr_Code', mensagens_por_agenciado=msgs_map)

        return Response({
            'enviados': enviados,
            'erros': erros,
            'sem_numero': sem_numero,
            'total_pre_selecao': len(emails),
            'total_encontrados': len(agenciados),
        })

    # Legacy path: use WhatsApp service with template_sid
    service = get_whatsapp_service()
    resultados = service.enviar_para_lista(
        agenciados=agenciados,
        proposta=proposta,
        dia_filmagem=dia,
        template_sid=template_sid,
        variaveis=variaveis,
        enviado_por=request.user,
    )

    return Response({
        'enviados': resultados['enviados'],
        'erros': resultados['erros'],
        'sem_numero': resultados['sem_numero'],
        'total_pre_selecao': len(emails),
        'total_encontrados': len(agenciados),
    })


# ─── Listar mensagens ────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def listar_mensagens(request):
    """List WhatsApp messages for a proposal/filming day."""
    tenant = request.user.profile.tenant
    qs = MensagemWhatsApp.objects.filter(tenant=tenant)

    proposta_id = request.query_params.get('proposta_id')
    dia_filmagem_id = request.query_params.get('dia_filmagem_id')
    agenciado_id = request.query_params.get('agenciado_id')

    if proposta_id:
        qs = qs.filter(proposta_id=proposta_id)
    if dia_filmagem_id:
        qs = qs.filter(dia_filmagem_id=dia_filmagem_id)
    if agenciado_id:
        qs = qs.filter(agenciado_id=agenciado_id)

    mensagens = qs.select_related('agenciado', 'proposta').values(
        'id',
        'agenciado__id',
        'agenciado__nome_artistico',
        'agenciado__nome_completo',
        'proposta__id',
        'proposta__nome',
        'numero_destino',
        'estado',
        'erro_detalhe',
        'enviada_em',
        'template_sid',
        'dados_enviados',
        'modo_envio',
        'texto_enviado',
    )

    data = []
    for m in mensagens:
        data.append({
            'id': m['id'],
            'agenciado_id': m['agenciado__id'],
            'agenciado_nome': m['agenciado__nome_artistico'] or m['agenciado__nome_completo'],
            'proposta_id': m['proposta__id'],
            'proposta_nome': m['proposta__nome'],
            'numero_destino': m['numero_destino'],
            'estado': m['estado'],
            'erro_detalhe': m['erro_detalhe'],
            'enviada_em': m['enviada_em'],
            'template_sid': m['template_sid'],
            'dados_enviados': m['dados_enviados'],
            'modo_envio': m['modo_envio'],
            'texto_enviado': m['texto_enviado'],
        })

    return Response(data)


# ─── Listar respostas ─────────────────────────────────────────────────────────

@api_view(['GET'])
@permission_classes([IsAuthenticated])
def listar_respostas(request):
    """List conversation responses for a proposal, grouped by filming day."""
    tenant = request.user.profile.tenant
    proposta_id = request.query_params.get('proposta_id')

    if not proposta_id:
        return Response({'erro': 'proposta_id é obrigatório.'}, status=status.HTTP_400_BAD_REQUEST)

    try:
        proposta = PropostaFig.objects.get(id=proposta_id, tenant=tenant)
    except PropostaFig.DoesNotExist:
        return Response({'erro': 'Proposta não encontrada.'}, status=status.HTTP_404_NOT_FOUND)

    DIAS_SEMANA_PT = {
        0: 'segunda', 1: 'terça', 2: 'quarta',
        3: 'quinta', 4: 'sexta', 5: 'sábado', 6: 'domingo',
    }
    STATUS_ORDER = {
        'disponivel': 0, 'indisponivel': 1,
        'disponivel_parcial': 2, 'sem_resposta': 3,
    }

    dias = DiaFilmagem.objects.filter(proposta=proposta).order_by('numero_dia')
    result = []

    for dia in dias:
        data_str = dia.data_filmagem.strftime('%d/%m/%Y') if dia.data_filmagem else ''
        dia_semana = DIAS_SEMANA_PT.get(dia.data_filmagem.weekday(), '') if dia.data_filmagem else ''

        # All messages sent for this day — keep latest per agenciado
        msgs = MensagemWhatsApp.objects.filter(
            tenant=tenant, proposta=proposta, dia_filmagem=dia,
        ).select_related('agenciado').order_by('agenciado_id', '-enviada_em')

        enviados = {}
        for m in msgs:
            if m.agenciado_id not in enviados:
                enviados[m.agenciado_id] = {
                    'agenciado': m.agenciado,
                    'enviada_em': m.enviada_em,
                }

        if not enviados:
            result.append({
                'dia_filmagem_id': dia.id,
                'numero_dia': dia.numero_dia,
                'data': data_str,
                'dia_semana': dia_semana,
                'total_convocados': 0,
                'total_disponiveis': 0,
                'total_indisponiveis': 0,
                'total_parciais': 0,
                'total_sem_resposta': 0,
                'agenciados': [],
            })
            continue

        # All conversas for this day — keep latest per agenciado
        conversas = ConversaWhatsApp.objects.filter(
            tenant=tenant, proposta=proposta, dia_filmagem=dia,
        ).select_related('agenciado').order_by('agenciado_id', '-atualizada_em')

        conversas_map = {}
        for c in conversas:
            if c.agenciado_id not in conversas_map:
                conversas_map[c.agenciado_id] = c

        agenciados_list = []
        counters = {'disponivel': 0, 'indisponivel': 0, 'disponivel_parcial': 0, 'sem_resposta': 0}

        for ag_id, info in enviados.items():
            ag = info['agenciado']
            conv = conversas_map.get(ag_id)

            if conv and conv.status:
                status_val = conv.status
                texto_lim = conv.texto_limitacao or None
                respondido_em = conv.atualizada_em.isoformat() if conv.atualizada_em else None
            else:
                status_val = 'sem_resposta'
                texto_lim = None
                respondido_em = None

            counters[status_val] = counters.get(status_val, 0) + 1

            agenciados_list.append({
                'agenciado_id': ag_id,
                'nome': ag.nome_artistico or ag.nome_completo or '',
                'telemovel': ag.whatsapp or ag.telemovel or '',
                'status': status_val,
                'texto_limitacao': texto_lim,
                'respondido_em': respondido_em,
                'mensagem_enviada_em': info['enviada_em'].isoformat(),
            })

        agenciados_list.sort(key=lambda a: (STATUS_ORDER.get(a['status'], 9), a['nome']))

        result.append({
            'dia_filmagem_id': dia.id,
            'numero_dia': dia.numero_dia,
            'data': data_str,
            'dia_semana': dia_semana,
            'total_convocados': len(enviados),
            'total_disponiveis': counters['disponivel'],
            'total_indisponiveis': counters['indisponivel'],
            'total_parciais': counters['disponivel_parcial'],
            'total_sem_resposta': counters['sem_resposta'],
            'agenciados': agenciados_list,
        })

    return Response(result)


# ─── Webhook ──────────────────────────────────────────────────────────────────

def _verify_meta_signature(request):
    """Verify the X-Hub-Signature-256 header from Meta webhook POSTs.

    Returns True if signature is valid. In DEBUG mode, skips verification
    when app_secret is not configured. In production, rejects if not configured.
    """
    app_secret = getattr(django_settings, 'WHATSAPP_APP_SECRET', '')
    if not app_secret:
        if django_settings.DEBUG:
            return True
        logger.warning("WHATSAPP_APP_SECRET not configured — rejecting webhook in production")
        return False

    signature_header = request.META.get('HTTP_X_HUB_SIGNATURE_256', '')
    if not signature_header:
        logger.warning("Meta webhook POST missing X-Hub-Signature-256 header")
        return False

    # Header format: "sha256=<hex_digest>"
    if not signature_header.startswith('sha256='):
        return False

    expected_signature = signature_header[7:]  # strip "sha256="
    computed_signature = hmac.new(
        app_secret.encode('utf-8'),
        request.body,
        hashlib.sha256,
    ).hexdigest()

    return hmac.compare_digest(computed_signature, expected_signature)


@csrf_exempt
def webhook(request):
    """Webhook para receber callbacks do WhatsApp (Meta Cloud API + Twilio fallback)."""

    # ── GET: Meta webhook verification ──
    if request.method == 'GET':
        mode = request.GET.get('hub.mode')
        token = request.GET.get('hub.verify_token')
        challenge = request.GET.get('hub.challenge')

        verify_token = getattr(django_settings, 'WHATSAPP_WEBHOOK_VERIFY_TOKEN', '')
        if not verify_token:
            logger.warning("WHATSAPP_WEBHOOK_VERIFY_TOKEN not configured — rejecting verification")
            return HttpResponse(status=403)
        if mode == 'subscribe' and token and hmac.compare_digest(token, verify_token):
            return HttpResponse(challenge, status=200, content_type='text/plain')
        return HttpResponse(status=403)

    if request.method != 'POST':
        return HttpResponse(status=405)

    # Detect payload format: Meta sends JSON, Twilio sends form-encoded
    content_type = request.content_type or ''

    if 'application/json' in content_type:
        # Verify Meta webhook signature before processing
        if not _verify_meta_signature(request):
            logger.warning("Meta webhook signature verification failed")
            return HttpResponse(status=403)
        return _handle_meta_webhook(request)
    else:
        return _handle_twilio_webhook(request)


def _handle_meta_webhook(request):
    """Process Meta WhatsApp Cloud API webhook payload."""
    try:
        data = json.loads(request.body)
    except (json.JSONDecodeError, ValueError):
        logger.warning("Meta webhook: invalid JSON body")
        return HttpResponse(status=400)

    # Meta always sends 'object': 'whatsapp_business_account'
    if data.get('object') != 'whatsapp_business_account':
        return HttpResponse(status=200)

    for entry in data.get('entry', []):
        for change in entry.get('changes', []):
            value = change.get('value', {})

            # ── Status updates (delivery receipts) ──
            for status_update in value.get('statuses', []):
                _handle_meta_status(status_update)

            # ── Inbound messages ──
            for message in value.get('messages', []):
                _handle_meta_message(message)

    return HttpResponse(status=200)


def _handle_meta_status(status_update):
    """Handle a Meta status update (sent, delivered, read, failed)."""
    META_STATUS_MAP = {
        'sent': 'enviada',
        'delivered': 'entregue',
        'read': 'lida',
        'failed': 'erro',
    }

    meta_status = status_update.get('status', '')
    message_id = status_update.get('id', '')
    novo_estado = META_STATUS_MAP.get(meta_status)

    if not novo_estado or not message_id:
        return

    update_fields = {'estado': novo_estado}
    if novo_estado == 'erro':
        errors = status_update.get('errors', [])
        error_msg = errors[0].get('title', '') if errors else ''
        update_fields['erro_detalhe'] = error_msg

    MensagemWhatsApp.objects.filter(twilio_message_sid=message_id).update(**update_fields)


def _handle_meta_message(message):
    """Handle an inbound Meta WhatsApp message."""
    from_number = message.get('from', '')  # e.g. '351912345678'
    msg_type = message.get('type', '')

    # Normalize to our internal 'whatsapp:+NUMBER' format for lookup
    lookup_number = f'whatsapp:+{from_number}' if from_number else ''

    agenciado = _find_agenciado_by_number(lookup_number)
    if not agenciado:
        logger.warning("Meta webhook: agenciado not found for inbound number")
        return

    if msg_type == 'interactive':
        interactive = message.get('interactive', {})
        interactive_type = interactive.get('type', '')
        if interactive_type == 'button_reply':
            button_id = interactive.get('button_reply', {}).get('id', '')
            if button_id:
                _handle_button(agenciado, button_id, {}, lookup_number)
        elif interactive_type == 'list_reply':
            list_id = interactive.get('list_reply', {}).get('id', '')
            if list_id:
                _handle_button(agenciado, list_id, {}, lookup_number)
    elif msg_type == 'button':
        # Template button reply
        button_payload = message.get('button', {}).get('payload', '')
        if button_payload:
            _handle_button(agenciado, button_payload, {}, lookup_number)
    elif msg_type == 'text':
        body = message.get('text', {}).get('body', '')
        if body:
            _handle_text(agenciado, body, lookup_number)
    else:
        logger.info("Meta webhook: unhandled message type '%s'", msg_type)


def _handle_twilio_webhook(request):
    """Process Twilio-format webhook payload (form-encoded). Kept as fallback."""
    message_sid = request.POST.get('MessageSid', '')
    message_status = request.POST.get('MessageStatus', '')
    body = request.POST.get('Body', '')
    button_payload = request.POST.get('ButtonPayload', '')
    from_number = request.POST.get('From', '')

    # ── Status callback (delivery receipts) ──
    if message_status and not body and not button_payload:
        STATUS_MAP = {
            'sent': 'enviada',
            'delivered': 'entregue',
            'read': 'lida',
            'failed': 'erro',
            'undelivered': 'erro',
        }
        novo_estado = STATUS_MAP.get(message_status)
        if novo_estado and message_sid:
            MensagemWhatsApp.objects.filter(twilio_message_sid=message_sid).update(
                estado=novo_estado,
                erro_detalhe=request.POST.get('ErrorMessage', '') if novo_estado == 'erro' else '',
            )
        return HttpResponse(status=200)

    # ── Inbound message (button or text) ──
    agenciado = _find_agenciado_by_number(from_number)
    if not agenciado:
        logger.warning("Twilio webhook: agenciado not found for inbound number")
        return HttpResponse(status=200)

    if button_payload:
        _handle_button(agenciado, button_payload, request.POST, from_number)
    elif body:
        _handle_text(agenciado, body, from_number)

    return HttpResponse(status=200)


# ─── Internal helpers ─────────────────────────────────────────────────────────

def _find_agenciado_by_number(from_number):
    """Find agenciado by WhatsApp number. from_number is like 'whatsapp:+351912345678'."""
    if not from_number:
        return None
    # Strip whatsapp: prefix and +
    raw = from_number.replace('whatsapp:', '').replace('+', '').strip()
    if not raw:
        return None

    # Try matching against whatsapp field, then telemovel
    for field_code, field_num in [('whatsapp_codigo', 'whatsapp'), ('telemovel_codigo', 'telemovel')]:
        candidates = UserInfo.objects.filter(**{f'{field_num}__isnull': False}).exclude(**{field_num: ''})
        for ag in candidates.iterator():
            num = (getattr(ag, field_num) or '').strip().replace(' ', '')
            code = (getattr(ag, field_code) or '+351').strip().replace('+', '')
            full = f"{code}{num}"
            if full == raw:
                return ag
    return None


def _get_latest_mensagem(agenciado, from_number=None):
    """Get the most recent MensagemWhatsApp sent to this agenciado."""
    msg = MensagemWhatsApp.objects.filter(
        agenciado=agenciado
    ).order_by('-enviada_em').first()
    if msg:
        return msg

    if from_number:
        return MensagemWhatsApp.objects.filter(
            numero_destino=from_number
        ).order_by('-enviada_em').first()
    return None


def _handle_button(agenciado, button_payload, post_data, from_number=None):
    """Process a button response from the template."""
    mensagem = _get_latest_mensagem(agenciado, from_number)
    if not mensagem:
        logger.warning("Button from agenciado %s but no sent message found", agenciado.id)
        return

    if mensagem.agenciado_id != agenciado.id:
        agenciado = mensagem.agenciado

    payload_lower = button_payload.strip().lower()

    if payload_lower in ('disponivel', 'disponível', '1', 'yes', 'sim'):
        resposta = 'disponivel'
    elif payload_lower in ('indisponivel', 'indisponível', '2', 'no', 'nao', 'não'):
        resposta = 'indisponivel'
    elif payload_lower in ('disponivel_parcial', 'disponível parcialmente', 'parcial', '3', 'limitado', 'limitada'):
        resposta = 'disponivel_parcial'
    else:
        logger.info("Unknown button payload from agenciado %s, treating as disponivel", agenciado.id)
        resposta = 'disponivel'

    conversa, created = ConversaWhatsApp.objects.update_or_create(
        agenciado=agenciado,
        mensagem_original=mensagem,
        defaults={
            'tenant': mensagem.tenant,
            'proposta': mensagem.proposta,
            'dia_filmagem': mensagem.dia_filmagem,
            'status': resposta,
            'data_filmagem': mensagem.dados_enviados.get('3', ''),
        },
    )

    if resposta == 'disponivel_parcial':
        conversa.estado = 'aguarda_followup'
        conversa.save(update_fields=['estado'])
        _enviar_followup(agenciado, conversa)
    else:
        conversa.estado = 'completa'
        conversa.save(update_fields=['estado'])


def _parse_resposta_from_text(body):
    """Try to match free-text to an availability response."""
    text = body.strip().lower()
    if text in ('disponivel', 'disponível', 'sim', 'yes', '1'):
        return 'disponivel'
    if text in ('indisponivel', 'indisponível', 'nao', 'não', 'no', '2'):
        return 'indisponivel'
    if text in ('parcial', 'parcialmente', 'disponivel parcial',
                'disponível parcialmente', 'limitado', 'limitada', '3'):
        return 'disponivel_parcial'
    return None


def _handle_text(agenciado, body, from_number=None):
    """Process a free-text response — either a follow-up or an availability answer."""
    conversa_followup = ConversaWhatsApp.objects.filter(
        agenciado=agenciado,
        estado='aguarda_followup',
    ).order_by('-criada_em').first()

    if conversa_followup:
        conversa_followup.texto_limitacao = body
        conversa_followup.estado = 'completa'
        conversa_followup.save(update_fields=['texto_limitacao', 'estado'])
        return

    resposta = _parse_resposta_from_text(body)
    if resposta:
        mensagem = _get_latest_mensagem(agenciado, from_number)
        if not mensagem:
            logger.warning("Text from agenciado %s but no sent message found", agenciado.id)
            return

        if mensagem.agenciado_id != agenciado.id:
            agenciado = mensagem.agenciado

        conversa, created = ConversaWhatsApp.objects.update_or_create(
            agenciado=agenciado,
            mensagem_original=mensagem,
            defaults={
                'tenant': mensagem.tenant,
                'proposta': mensagem.proposta,
                'dia_filmagem': mensagem.dia_filmagem,
                'status': resposta,
                'data_filmagem': mensagem.dados_enviados.get('3', ''),
            },
        )

        if resposta == 'disponivel_parcial':
            conversa.estado = 'aguarda_followup'
            conversa.save(update_fields=['estado'])
            _enviar_followup(agenciado, conversa)
        else:
            conversa.estado = 'completa'
            conversa.save(update_fields=['estado'])
        return

    logger.info("Unrecognised text response from agenciado %s", agenciado.id)


def _enviar_followup(agenciado, conversa):
    """Send a follow-up text asking about schedule limitations."""
    try:
        service = get_whatsapp_service()
        service.enviar_followup(agenciado, conversa)
    except NotImplementedError:
        logger.warning("WhatsApp follow-up nao implementado — aguarda integracao Meta")
    except Exception:
        logger.exception("Erro ao enviar follow-up para agenciado %s", agenciado.id)


def _get_numero_whatsapp(agenciado):
    """Build whatsapp:+code+number."""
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


