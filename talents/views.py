import logging
import re
import time
import urllib.parse
import urllib.request
import json
from datetime import date
from rest_framework.exceptions import PermissionDenied
from rest_framework import viewsets, filters, status, generics
from rest_framework.decorators import action
from rest_framework.parsers import MultiPartParser, FormParser
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.pagination import PageNumberPagination
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView
from django.conf import settings
from accounts.permissions import ModulePermission
from accounts.audit import AuditLogMixin
from backend.cache_utils import cached_response, set_cached_response, invalidate_tenant_cache, get_tenant_id


class PagamentoPagination(PageNumberPagination):
    page_size = 50
    page_size_query_param = 'page_size'
    max_page_size = 200
from django_filters.rest_framework import DjangoFilterBackend
from .filters import UserInfoFilter
from .models import (
    UserInfo, Departamento, Etiqueta, Nota, TrabalhoRealizado,
    Idioma, HabilidadeDanca, HabilidadeDesporto, HabilidadeLuta,
    HabilidadeMusica, HabilidadeOutros, PagamentoEfetuado, EmailLog
)
from .serializers import (
    UserInfoListSerializer, UserInfoDetailSerializer, UserInfoCreateUpdateSerializer,
    DepartamentoSerializer, EtiquetaSerializer, NotaSerializer, TrabalhoRealizadoSerializer,
    IdiomaSerializer, HabilidadeDancaSerializer, HabilidadeDesportoSerializer,
    HabilidadeLutaSerializer, HabilidadeMusicaSerializer, HabilidadeOutrosSerializer,
    PagamentoEfetuadoSerializer, EmailLogSerializer
)


class UserInfoViewSet(AuditLogMixin, viewsets.ModelViewSet):
    """
    API endpoints para Agenciados
    GET /api/agenciados/ - Listar todos os agenciados
    POST /api/agenciados/ - Criar novo agenciado
    GET /api/agenciados/{id}/ - Detalhes de um agenciado
    PUT /api/agenciados/{id}/ - Atualizar agenciado
    DELETE /api/agenciados/{id}/ - Eliminar agenciado
    """
    queryset = UserInfo.objects.all()
    permission_classes = [IsAuthenticated, ModulePermission]
    module_name = 'agenciados'
    audit_object_type = 'UserInfo'
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]

    filterset_class = UserInfoFilter
    search_fields = ['nome_completo', 'nome_artistico', 'email', 'numeracao']
    ordering_fields = [
        'nome_artistico', 'nome_completo',
        'data_inscricao', 'data_criacao',
        'idade', 'altura', 'numeracao',
    ]
    ordering = ['nome_artistico']

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context['request'] = self.request
        return context
    
    def get_queryset(self):
        """Filtrar por tenant do utilizador"""
        user = self.request.user
        if user.is_superuser:
            return UserInfo.objects.all()
        
        if hasattr(user, 'profile'):
            return (
                UserInfo.objects
                .filter(tenant=user.profile.tenant)
                .prefetch_related('etiquetas', 'trabalhos_realizados')
                .distinct()
            )
        return UserInfo.objects.none()
    
    def get_serializer_class(self):
        """Usar serializer diferente conforme a ação"""
        if self.action == 'list':
            return UserInfoListSerializer
        elif self.action in ['create', 'update', 'partial_update']:
            return UserInfoCreateUpdateSerializer
        return UserInfoDetailSerializer

    def list(self, request, *args, **kwargs):
        """Listagem com cache tenant-aware (5 min TTL)."""
        hit, data_or_key = cached_response('agenciados_list', request, timeout=300)
        if hit:
            return Response(data_or_key)
        response = super().list(request, *args, **kwargs)
        if response.status_code == 200:
            set_cached_response(data_or_key, response.data, timeout=300)
        return response

    def perform_create(self, serializer):
        from accounts.models import UserProfile

        if not self.request.user.is_authenticated:
            raise PermissionDenied("User não autenticado")

        try:
            profile = self.request.user.profile
            serializer.save(tenant=profile.tenant)
        except UserProfile.DoesNotExist:
            raise PermissionDenied(f"User {self.request.user.username} não tem UserProfile")
        except AttributeError:
            profile = UserProfile.objects.get(user=self.request.user)
            serializer.save(tenant=profile.tenant)

        # Invalidar cache do tenant (usar tenant do objecto, não do user, para superusers)
        instance = serializer.instance
        invalidate_tenant_cache('agenciados_list', instance.tenant_id)

        # Audit log
        from accounts.audit import create_audit_log, _serialize_instance, _build_create_detalhe
        obj_type = getattr(self, 'audit_object_type', instance.__class__.__name__)
        create_audit_log(
            user=self.request.user,
            acao='criar',
            modulo=getattr(self, 'module_name', 'desconhecido'),
            objeto_tipo=obj_type,
            objeto_id=instance.pk,
            objeto_descricao=self._get_object_description(instance),
            dados_novos=_serialize_instance(instance),
            request=self.request,
            detalhe=_build_create_detalhe(instance, obj_type),
        )

    def perform_update(self, serializer):
        super().perform_update(serializer)
        invalidate_tenant_cache('agenciados_list', serializer.instance.tenant_id)

    def perform_destroy(self, instance):
        tid = instance.tenant_id
        super().perform_destroy(instance)
        invalidate_tenant_cache('agenciados_list', tid)

    def _rebuild_habilidades(self, instance, data):
        """
        Recria os objetos de habilidade relacionados a partir dos dados do request
        e reconstrói os campos lista_* desnormalizados.
        Chamado após update/partial_update para manter tudo sincronizado.
        """
        skill_map = {
            'idiomas_falas':        (Idioma,             'nome',        'lista_idiomas'),
            'habilidades_danca':    (HabilidadeDanca,    'tipo',        'lista_dancas'),
            'habilidades_desporto': (HabilidadeDesporto, 'tipo',        'lista_desportos'),
            'habilidades_luta':     (HabilidadeLuta,     'tipo',        'lista_lutas'),
            'habilidades_musica':   (HabilidadeMusica,   'instrumento', 'lista_musica'),
            'habilidades_outros':   (HabilidadeOutros,   'tipo',        'lista_outras_habilidades'),
        }
        update_fields = []
        for form_key, (Model, field_name, lista_field) in skill_map.items():
            values = data.getlist(form_key) if hasattr(data, 'getlist') else data.get(form_key, [])
            if not isinstance(values, list):
                values = [values] if values else []
            values = [v.strip() for v in values if v and str(v).strip()]
            if form_key in data or (hasattr(data, 'getlist') and data.getlist(form_key)):
                Model.objects.filter(user_info=instance).delete()
                for val in values:
                    Model.objects.create(user_info=instance, **{field_name: val})
                setattr(instance, lista_field, ', '.join(values))
                update_fields.append(lista_field)
        if update_fields:
            instance.save(update_fields=update_fields)

    def update(self, request, *args, **kwargs):
        response = super().update(request, *args, **kwargs)
        instance = self.get_object()
        self._rebuild_habilidades(instance, request.data)
        return response

    def partial_update(self, request, *args, **kwargs):
        response = super().partial_update(request, *args, **kwargs)
        instance = self.get_object()
        self._rebuild_habilidades(instance, request.data)
        return response

    @action(detail=True, methods=['post'])
    def add_nota(self, request, pk=None):
        """Adicionar nota ao agenciado"""
        agenciado = self.get_object()
        serializer = NotaSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(user_info=agenciado)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    @action(detail=True, methods=['post'])
    def add_departamento(self, request, pk=None):
        """Adicionar departamento ao agenciado"""
        agenciado = self.get_object()
        serializer = DepartamentoSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(user_info=agenciado)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    @action(detail=True, methods=['post'])
    def add_etiqueta(self, request, pk=None):
        """Adicionar etiqueta ao agenciado"""
        agenciado = self.get_object()
        serializer = EtiquetaSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(user_info=agenciado)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    @action(detail=False, methods=['post'])
    def enviar_email(self, request):
        """Enviar email via SendGrid Dynamic Template para agenciados selecionados."""
        from django.conf import settings as django_settings
        from django.core.mail import EmailMessage
        from .models import EmailLog

        assunto = request.data.get('assunto', '').strip()
        mensagem = request.data.get('mensagem', '').strip()

        if not assunto or not mensagem:
            return Response(
                {'error': 'Assunto e mensagem são obrigatórios.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        agenciado_ids = request.data.get('agenciado_ids', None)
        if agenciado_ids and isinstance(agenciado_ids, list):
            queryset = self.get_queryset().filter(id__in=agenciado_ids)
        else:
            queryset = self.filter_queryset(self.get_queryset())

        agenciados = list(
            queryset
            .exclude(email='')
            .exclude(email__icontains='placeholder.local')
            .values('id', 'email', 'nome_artistico', 'nome_completo')
        )

        if not agenciados:
            return Response(
                {'error': 'Nenhum agenciado com email válido encontrado.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        template_id = getattr(django_settings, 'SENDGRID_TEMPLATE_ID', '')
        from_email = django_settings.DEFAULT_FROM_EMAIL
        enviados = 0
        erros = 0
        detalhes = []

        for ag in agenciados:
            nome = ag['nome_artistico'] or ag['nome_completo']
            try:
                msg = EmailMessage(
                    subject=assunto,
                    body='',
                    from_email=from_email,
                    to=[ag['email']],
                )
                msg.template_id = template_id
                msg.merge_global_data = {
                    'subject-line': assunto,
                    'name': nome,
                    'message': mensagem,
                }
                msg.send()

                EmailLog.objects.create(
                    tipo='geral',
                    agenciado_id=ag['id'],
                    email_destino=ag['email'],
                    assunto=assunto,
                    mensagem=mensagem,
                    estado='enviado',
                    enviado_por=request.user,
                    enviado_por_nome=request.user.get_full_name() or request.user.email,
                )
                enviados += 1
                detalhes.append({'id': ag['id'], 'email': ag['email'], 'estado': 'enviado'})
            except Exception as e:
                erros += 1
                logger.exception('Erro ao enviar email geral para agenciado %s', ag['id'])
                EmailLog.objects.create(
                    tipo='geral',
                    agenciado_id=ag['id'],
                    email_destino=ag['email'],
                    assunto=assunto,
                    mensagem=mensagem,
                    estado='erro',
                    erro_detalhe='Falha no envio do email.',
                    enviado_por=request.user,
                    enviado_por_nome=request.user.get_full_name() or request.user.email,
                )
                detalhes.append({'id': ag['id'], 'email': ag['email'], 'estado': 'erro', 'erro': 'Falha no envio do email.'})

        return Response({
            'enviados': enviados,
            'erros': erros,
            'total': len(agenciados),
            'detalhes': detalhes,
        })

    @action(detail=True, methods=['post'], url_path='email-financeiro')
    def email_financeiro(self, request, pk=None):
        """
        POST /api/talents/agenciados/{id}/email-financeiro/
        Envia email financeiro via SendGrid Dynamic Template com tabela de dias selecionados.
        """
        from django.core.mail import EmailMessage as DjangoEmailMessage
        from .models import EmailLog
        from decimal import Decimal

        agenciado = self.get_object()

        if not agenciado.email or 'placeholder' in agenciado.email:
            return Response(
                {'error': 'Este agenciado não tem email registado.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        dias_selecionados = request.data.get('dias_selecionados', [])
        if not dias_selecionados or not isinstance(dias_selecionados, list):
            return Response(
                {'error': 'Seleciona pelo menos um dia de filmagem.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Calculate totals
        valor_total = Decimal('0.00')
        for dia in dias_selecionados:
            valor = Decimal(str(dia.get('valor', 0) or 0))
            horas_extra = Decimal(str(dia.get('horas_extra', 0) or 0))
            valor_total += valor + horas_extra

        # Unique proposal names
        nomes_propostas = []
        seen = set()
        for dia in dias_selecionados:
            nome = dia.get('proposta_nome', '')
            if nome and nome not in seen:
                nomes_propostas.append(nome)
                seen.add(nome)
        nome_projetos = ', '.join(nomes_propostas)

        nome_agenciado = agenciado.nome_artistico or agenciado.nome_completo

        # Build HTML table
        tabela_html = self._build_tabela_financeiro(dias_selecionados, nome_agenciado, valor_total)

        assunto = f'AUTORIZAÇÃO DE PAGAMENTO | {nome_projetos}'

        # Send via SendGrid Dynamic Template
        template_id = 'd-6dd891666e7b451a8a0b0ed20d54c039'
        from_email = 'Maria Rosa | Estoril Models <contabilidade@estorilmodels.pt>'

        try:
            msg = DjangoEmailMessage(
                subject=assunto,
                body='',
                from_email=from_email,
                to=[agenciado.email],
            )
            msg.template_id = template_id
            msg.merge_global_data = {
                'subject-line': assunto,
                'nome': nome_agenciado,
                'tabela_html': tabela_html,
                'nome_projetos': nome_projetos,
                'valor_total': f'€{valor_total:.2f}',
                'email': agenciado.email,
            }
            msg.send()

            # Resolve proposta FK (first proposta in selection)
            proposta_fk = None
            first_proposta_id = None
            for d in dias_selecionados:
                pid = d.get('proposta_id')
                if pid:
                    first_proposta_id = pid
                    break
            if first_proposta_id:
                from proposals.models import PropostaFig
                proposta_fk = PropostaFig.objects.filter(pk=first_proposta_id).first()

            # Get earliest data_filmagem as data_participacao
            datas = [d.get('data_filmagem') for d in dias_selecionados if d.get('data_filmagem')]
            data_part = min(datas) if datas else None

            EmailLog.objects.create(
                agenciado=agenciado,
                email_destino=agenciado.email,
                tipo='financeiro',
                assunto=assunto,
                proposta=proposta_fk,
                mensagem=tabela_html,
                dados_enviados=dias_selecionados,
                valor_total=valor_total,
                data_participacao=data_part,
                estado='enviado',
                enviado_por=request.user,
                enviado_por_nome=request.user.get_full_name() or request.user.email,
            )

            # Mark propostas_por_faturar with email_financeiro_enviado date
            from django.utils import timezone
            agora = timezone.now().isoformat()
            proposta_ids_enviadas = {d.get('proposta_id') for d in dias_selecionados if d.get('proposta_id')}
            por_faturar = agenciado.propostas_por_faturar or []
            updated = False
            for entry in por_faturar:
                if entry.get('id') in proposta_ids_enviadas:
                    entry['email_financeiro_enviado'] = agora
                    updated = True
            if updated:
                UserInfo.objects.filter(pk=agenciado.pk).update(
                    propostas_por_faturar=por_faturar,
                )

            return Response({
                'success': True,
                'email': agenciado.email,
                'valor_total': str(valor_total),
                'nome_projetos': nome_projetos,
            })

        except Exception:
            logger.exception('Erro ao enviar email financeiro para agenciado %s', agenciado.id)
            EmailLog.objects.create(
                agenciado=agenciado,
                email_destino=agenciado.email,
                tipo='financeiro',
                assunto=assunto,
                mensagem=tabela_html,
                dados_enviados=dias_selecionados,
                valor_total=valor_total,
                estado='erro',
                erro_detalhe='Falha no envio do email financeiro.',
                enviado_por=request.user,
                enviado_por_nome=request.user.get_full_name() or request.user.email,
            )
            return Response(
                {'error': 'Erro ao enviar email financeiro. Tente novamente.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

    @staticmethod
    def _build_tabela_financeiro(dias, nome_agenciado, valor_total):
        """Generate inline-styled HTML table for email clients."""
        from decimal import Decimal
        from html import escape

        nome_safe = escape(str(nome_agenciado))

        rows = ''
        for i, dia in enumerate(dias):
            bg = '#ffffff' if i % 2 == 0 else '#f5f5f5'
            valor = Decimal(str(dia.get('valor', 0) or 0))
            horas_extra = Decimal(str(dia.get('horas_extra', 0) or 0))
            data = escape(str(dia.get('data_filmagem', '') or ''))
            proposta_nome = escape(str(dia.get('proposta_nome', '') or ''))

            rows += f'''<tr style="background-color:{bg};">
                <td style="padding:10px;border:1px solid #dddddd;font-size:14px;">{proposta_nome}</td>
                <td style="padding:10px;border:1px solid #dddddd;font-size:14px;">{data}</td>
                <td style="padding:10px;border:1px solid #dddddd;font-size:14px;text-align:right;">€{valor:.2f}</td>
                <td style="padding:10px;border:1px solid #dddddd;font-size:14px;text-align:right;">{f"€{horas_extra:.2f}" if horas_extra > 0 else ""}</td>
                <td style="padding:10px;border:1px solid #dddddd;font-size:14px;">{nome_safe}</td>
            </tr>'''

        return f'''<table style="width:100%;border-collapse:collapse;font-family:Arial,Helvetica,sans-serif;">
            <thead>
                <tr style="background-color:#1a1a1a;">
                    <th style="padding:10px;border:1px solid #dddddd;color:#ffffff;font-weight:bold;font-size:13px;text-align:left;">Proposta</th>
                    <th style="padding:10px;border:1px solid #dddddd;color:#ffffff;font-weight:bold;font-size:13px;text-align:left;">Data de Filmagem</th>
                    <th style="padding:10px;border:1px solid #dddddd;color:#ffffff;font-weight:bold;font-size:13px;text-align:right;">Valor</th>
                    <th style="padding:10px;border:1px solid #dddddd;color:#ffffff;font-weight:bold;font-size:13px;text-align:right;">Hora Extra</th>
                    <th style="padding:10px;border:1px solid #dddddd;color:#ffffff;font-weight:bold;font-size:13px;text-align:left;">User</th>
                </tr>
            </thead>
            <tbody>
                {rows}
                <tr style="background-color:#7B1C4E;">
                    <td style="padding:10px;border:1px solid #dddddd;color:#ffffff;font-weight:bold;font-size:14px;" colspan="2">TOTAL</td>
                    <td style="padding:10px;border:1px solid #dddddd;color:#ffffff;font-weight:bold;font-size:14px;text-align:right;" colspan="2">€{valor_total:.2f}</td>
                    <td style="padding:10px;border:1px solid #dddddd;color:#ffffff;font-weight:bold;font-size:14px;">{nome_safe}</td>
                </tr>
            </tbody>
        </table>'''

    @action(detail=False, methods=['get'])
    def aniversarios(self, request):
        """Agenciados que fazem anos hoje (mesmo dia e mês)"""
        hoje = date.today()
        qs = (
            self.get_queryset()
            .filter(data_nascimento__month=hoje.month, data_nascimento__day=hoje.day)
            .order_by('nome_artistico')
        )
        serializer = UserInfoListSerializer(qs, many=True, context={'request': request})
        return Response(serializer.data)

    @action(detail=False, methods=['get'])
    def stats(self, request):
        """Estatísticas gerais dos agenciados"""
        queryset = self.get_queryset()
        return Response({
            'total': queryset.count(),
            'disponivel': queryset.filter(estado='disponivel').count(),
            'pendentes': queryset.filter(status='pending').count(),
            'por_genero': {
                'masculino': queryset.filter(genero='Masculino').count(),
                'feminino': queryset.filter(genero='Feminino').count(),
            }
        })

    @action(detail=True, methods=['get'], url_path='dias-por-faturar')
    def dias_por_faturar(self, request, pk=None):
        """
        Retorna as propostas por faturar do agenciado com detalhe por dia:
        cachet, horas extra, total por dia e total por proposta.

        Verifica duas fontes:
        1. AgenciadoDia records (sistema novo)
        2. DiaFilmagem.agenciados_foi legacy text fields (editor de propostas)
        """
        from proposals.models import AgenciadoDia, DiaFilmagem
        agenciado = self.get_object()
        por_faturar = agenciado.propostas_por_faturar or []
        proposta_ids = [p['id'] for p in por_faturar if p.get('id')]

        # Source 1: AgenciadoDia records
        ag_dias = (
            AgenciadoDia.objects
            .filter(
                user_info=agenciado,
                foi_filmagem=True,
                dia_filmagem__proposta_id__in=proposta_ids,
            )
            .select_related('dia_filmagem__proposta')
            .order_by('dia_filmagem__data_filmagem')
        )

        dias_por_proposta: dict = {}
        dias_ids_vistos: set = set()  # track dia IDs already added
        for ag_dia in ag_dias:
            pid = ag_dia.dia_filmagem.proposta_id
            if pid not in dias_por_proposta:
                dias_por_proposta[pid] = []
            cachet = float(ag_dia.cachet_agenciado or 0)
            horas = float(ag_dia.num_horas_extra or 0)
            valor_hora = float(ag_dia.valor_horas_extra or 0)
            total_dia = cachet + horas * valor_hora
            dias_por_proposta[pid].append({
                'dia_filmagem_id': ag_dia.dia_filmagem_id,
                'data': ag_dia.dia_filmagem.data_filmagem.isoformat()
                        if ag_dia.dia_filmagem.data_filmagem else None,
                'cachet': cachet,
                'horas_extra': horas,
                'valor_hora_extra': valor_hora,
                'total': total_dia,
            })
            dias_ids_vistos.add(ag_dia.dia_filmagem_id)

        # Source 2: Legacy text fields (agenciados_foi)
        email = (agenciado.email or '').strip().lower()
        if email:
            legacy_dias = (
                DiaFilmagem.objects
                .filter(
                    proposta_id__in=proposta_ids,
                    agenciados_foi__icontains=email,
                )
                .select_related('proposta')
                .order_by('data_filmagem')
            )
            for dia in legacy_dias:
                if dia.id in dias_ids_vistos:
                    continue
                emails_in_list = {
                    e.strip().lower()
                    for e in (dia.agenciados_foi or '').split(',')
                    if e.strip()
                }
                if email not in emails_in_list:
                    continue
                pid = dia.proposta_id
                if pid not in dias_por_proposta:
                    dias_por_proposta[pid] = []
                cachet = float(dia.cachet_agenciado or 0)
                total_dia = cachet
                dias_por_proposta[pid].append({
                    'dia_filmagem_id': dia.id,
                    'data': dia.data_filmagem.isoformat()
                            if dia.data_filmagem else None,
                    'cachet': cachet,
                    'horas_extra': 0,
                    'valor_hora_extra': 0,
                    'total': total_dia,
                })

        result = []
        for entry in por_faturar:
            pid = entry.get('id')
            if not pid:
                result.append({'id': None, 'nome': entry.get('nome', ''), 'dias': [], 'total': 0})
                continue
            dias = dias_por_proposta.get(pid, [])
            result.append({
                'id': pid,
                'nome': entry.get('nome', ''),
                'dias': dias,
                'total': sum(d['total'] for d in dias),
            })
        return Response(result)

    @action(detail=True, methods=['get'])
    def propostas(self, request, pk=None):
        """Propostas em que o agenciado participou (pesquisa por email nos campos de texto dos dias)."""
        from proposals.models import DiaFilmagem
        from django.db.models import Q
        agenciado = self.get_object()
        email = agenciado.email
        if not email:
            return Response([])
        dias = (
            DiaFilmagem.objects
            .filter(
                Q(agenciados_foi__icontains=email) |
                Q(agenciados_escolhidos__icontains=email) |
                Q(agenciados_pre_selecao__icontains=email)
            )
            .select_related('proposta')
            .prefetch_related('agenciados')
            .order_by('data_filmagem')
        )
        propostas_dict = {}
        for dia in dias:
            proposta = dia.proposta
            pid = proposta.id
            if pid not in propostas_dict:
                propostas_dict[pid] = {
                    'id': pid,
                    'nome': proposta.nome,
                    'produtora': proposta.produtora,
                    'estado': proposta.estado,
                    'datas_filmagem': [],
                    'valor_cachet': 0,
                }
            if dia.data_filmagem:
                data_str = dia.data_filmagem.isoformat()
                if data_str not in propostas_dict[pid]['datas_filmagem']:
                    propostas_dict[pid]['datas_filmagem'].append(data_str)
            # Cachet deste agenciado neste dia
            ag_dia = next((a for a in dia.agenciados.all() if a.user_info_id == agenciado.id), None)
            if ag_dia:
                cachet = float(ag_dia.cachet_agenciado or 0)
                horas = float(ag_dia.num_horas_extra or 0)
                valor_hora = float(ag_dia.valor_horas_extra or 0)
                propostas_dict[pid]['valor_cachet'] += cachet + horas * valor_hora
        return Response(list(propostas_dict.values()))

    @action(detail=True, methods=['get'])
    def emails(self, request, pk=None):
        """Emails enviados a este agenciado (FK directa OR email_destino match)."""
        from django.db.models import Q
        agenciado = self.get_object()

        qs = EmailLog.objects.select_related('proposta').filter(
            Q(agenciado=agenciado)
            | Q(email_destino__iexact=agenciado.email)
        ).order_by('-enviado_em')

        tipo = request.query_params.get('tipo')
        if tipo in ('financeiro', 'geral'):
            qs = qs.filter(tipo=tipo)

        results = []
        for e in qs:
            proposta_nome = None
            if e.proposta:
                proposta_nome = e.proposta.nome
            results.append({
                'id': e.id,
                'tipo': e.tipo,
                'assunto': e.assunto,
                'proposta_id': e.proposta_id,
                'proposta_nome': proposta_nome,
                'valor_total': str(e.valor_total) if e.valor_total is not None else None,
                'data_participacao': e.data_participacao.isoformat() if e.data_participacao else None,
                'enviado_em': e.enviado_em.isoformat() if e.enviado_em else None,
                'enviado_por_nome': e.enviado_por_nome,
                'estado': e.estado,
            })

        return Response(results)


class DepartamentoViewSet(AuditLogMixin, viewsets.ModelViewSet):
    queryset = Departamento.objects.all()
    serializer_class = DepartamentoSerializer
    permission_classes = [IsAuthenticated, ModulePermission]
    module_name = 'agenciados'
    audit_object_type = 'Departamento'

    def get_queryset(self):
        user = self.request.user
        if user.is_superuser:
            return Departamento.objects.all()
        if hasattr(user, 'profile'):
            return Departamento.objects.filter(user_info__tenant=user.profile.tenant)
        return Departamento.objects.none()


class EtiquetaViewSet(AuditLogMixin, viewsets.ModelViewSet):
    queryset = Etiqueta.objects.all()
    serializer_class = EtiquetaSerializer
    permission_classes = [IsAuthenticated, ModulePermission]
    module_name = 'agenciados'
    audit_object_type = 'Etiqueta'

    def get_queryset(self):
        user = self.request.user
        if user.is_superuser:
            return Etiqueta.objects.all()
        if hasattr(user, 'profile'):
            return Etiqueta.objects.filter(user_info__tenant=user.profile.tenant)
        return Etiqueta.objects.none()


class NotaViewSet(AuditLogMixin, viewsets.ModelViewSet):
    queryset = Nota.objects.all()
    serializer_class = NotaSerializer
    permission_classes = [IsAuthenticated, ModulePermission]
    module_name = 'agenciados'
    audit_object_type = 'Nota'

    def get_queryset(self):
        user = self.request.user
        if user.is_superuser:
            return Nota.objects.all()
        if hasattr(user, 'profile'):
            return Nota.objects.filter(user_info__tenant=user.profile.tenant)
        return Nota.objects.none()


class TrabalhoRealizadoViewSet(AuditLogMixin, viewsets.ModelViewSet):
    queryset = TrabalhoRealizado.objects.all()
    serializer_class = TrabalhoRealizadoSerializer
    permission_classes = [IsAuthenticated, ModulePermission]
    module_name = 'agenciados'
    audit_object_type = 'TrabalhoRealizado'

    def get_queryset(self):
        user = self.request.user
        if user.is_superuser:
            return TrabalhoRealizado.objects.all()
        if hasattr(user, 'profile'):
            return TrabalhoRealizado.objects.filter(user_info__tenant=user.profile.tenant)
        return TrabalhoRealizado.objects.none()


class IdiomaViewSet(AuditLogMixin, viewsets.ModelViewSet):
    queryset = Idioma.objects.all()
    serializer_class = IdiomaSerializer
    permission_classes = [IsAuthenticated, ModulePermission]
    module_name = 'agenciados'
    audit_object_type = 'Idioma'

    def get_queryset(self):
        user = self.request.user
        if user.is_superuser:
            return Idioma.objects.all()
        if hasattr(user, 'profile'):
            return Idioma.objects.filter(user_info__tenant=user.profile.tenant)
        return Idioma.objects.none()


class PagamentoEfetuadoViewSet(AuditLogMixin, viewsets.ModelViewSet):
    serializer_class = PagamentoEfetuadoSerializer
    permission_classes = [IsAuthenticated, ModulePermission]
    module_name = 'pagamentos'
    audit_object_type = 'PagamentoEfetuado'
    pagination_class = PagamentoPagination

    def _invalidate_financeiro(self):
        """Pagamentos afetam o financeiro das propostas — invalidar."""
        tenant_id = get_tenant_id(self.request)
        if tenant_id:
            invalidate_tenant_cache('propostas_financeiro', tenant_id)

    def perform_create(self, serializer):
        super().perform_create(serializer)
        self._invalidate_financeiro()

    def perform_update(self, serializer):
        super().perform_update(serializer)
        self._invalidate_financeiro()

    def perform_destroy(self, instance):
        super().perform_destroy(instance)
        self._invalidate_financeiro()
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    filterset_fields = ['user_info']
    search_fields = ['nome_rv', 'email_usuario', 'numero_rv', 'descricao', 'propostas_a_pagar']
    ordering_fields = ['data_pagamento', 'valor', 'nome_rv']
    ordering = ['-data_pagamento']

    def get_queryset(self):
        from django.db.models import Q
        user = self.request.user
        if user.is_superuser:
            return PagamentoEfetuado.objects.select_related('user_info').all()
        if hasattr(user, 'profile'):
            tenant = user.profile.tenant
            return (
                PagamentoEfetuado.objects
                .select_related('user_info')
                .filter(Q(user_info__tenant=tenant) | Q(user_info__isnull=True))
            )
        return PagamentoEfetuado.objects.none()

    def get_serializer_context(self):
        context = super().get_serializer_context()
        from proposals.models import PropostaFig
        lookup = {}
        for p in PropostaFig.objects.only('id', 'nome', 'unique_id_bubble'):
            entry = {'id': p.id, 'nome': p.nome}
            if p.unique_id_bubble:
                lookup[p.unique_id_bubble] = entry
            # também indexar por ID Django (para pagamentos criados localmente)
            lookup[str(p.id)] = entry
        context['propostas_lookup'] = lookup
        return context

    @action(detail=False, methods=['get'])
    def stats(self, request):
        qs = self.get_queryset()
        from django.db.models import Sum, Count
        agg = qs.aggregate(total_valor=Sum('valor'), total=Count('id'))
        return Response({
            'total': agg['total'] or 0,
            'total_valor': float(agg['total_valor'] or 0),
        })


# ---------------------------------------------------------------------------
# Utilitário de cálculo de idade
# ---------------------------------------------------------------------------

def calcular_idade(data_nascimento):
    """Devolve a idade em anos inteiros ou None se a data for inválida."""
    if not data_nascimento:
        return None
    hoje = date.today()
    try:
        if isinstance(data_nascimento, str):
            from datetime import datetime
            data_nascimento = datetime.strptime(data_nascimento, '%Y-%m-%d').date()
        return hoje.year - data_nascimento.year - (
            (hoje.month, hoje.day) < (data_nascimento.month, data_nascimento.day)
        )
    except (ValueError, TypeError):
        return None


# ---------------------------------------------------------------------------
# Endpoint público de inscrição (sem autenticação)
# ---------------------------------------------------------------------------

# Campos diretos do modelo UserInfo aceites no formulário público
CAMPOS_USERINFO = [
    'nome_completo', 'nome_artistico', 'data_nascimento',
    'tipo_identificacao', 'numero_identificacao',
    'nome_responsavel', 'nif_responsavel',
    'nif', 'iban', 'genero', 'etnia',
    'email', 'telemovel', 'telemovel_codigo',
    'whatsapp', 'whatsapp_codigo', 'instagram',
    'como_conheceu_agencia',
    'morada', 'localidade', 'codigo_postal', 'pais_residencia',
    'ocupacao', 'outras_agencias', 'outras_habilidades',
    'altura', 'peso',
    'tipo_cabelo', 'cor_cabelo', 'cor_olhos',
    'sapato', 'camisa', 'casaco', 'calca',
    'tem_tattoo', 'onde_tattoo',
    'tem_piercing', 'onde_piercing',
    'alimentacao',
    'carta_carro', 'carta_mota', 'carta_mota_125cc', 'carta_pesados', 'carta_patrao_local',
]

CAMPOS_BOOL = {'tem_tattoo', 'tem_piercing', 'carta_carro', 'carta_mota', 'carta_mota_125cc', 'carta_pesados', 'carta_patrao_local'}

CAMPOS_DECIMAL = {'altura', 'peso'}

CAMPOS_FOTOS = [
    'foto_rosto_sorriso', 'foto_corpo_inteiro', 'foto_rosto_serio',
    'foto_dia_a_dia_1', 'foto_dia_a_dia_2', 'foto_dia_a_dia_3',
    'foto_dia_a_dia_4', 'foto_dia_a_dia_5', 'assinatura',
]


logger = logging.getLogger(__name__)


class InscricaoThrottle(AnonRateThrottle):
    rate = '5/hour'


def verify_recaptcha(token):
    """Verify reCAPTCHA v3 token with Google. Returns score (0.0-1.0) or None on failure."""
    secret = getattr(settings, 'RECAPTCHA_SECRET_KEY', '')
    if not secret or not token:
        return None
    try:
        data = urllib.parse.urlencode({
            'secret': secret,
            'response': token,
        }).encode()
        req = urllib.request.Request('https://www.google.com/recaptcha/api/siteverify', data=data)
        with urllib.request.urlopen(req, timeout=5) as resp:
            result = json.loads(resp.read())
        if result.get('success'):
            return result.get('score', 0.0)
    except Exception as e:
        logger.warning('reCAPTCHA verification failed: %s', e)
    return None


class InscricaoPublicaView(APIView):
    """
    POST /api/inscricao/
    Endpoint público (sem JWT) para submissão do formulário de inscrição.
    Cria um agenciado com status='pending' no tenant padrão.

    Segurança:
    - Rate limiting: 5 pedidos/hora por IP
    - Honeypot: campo 'website' deve estar vazio
    - Tempo mínimo: >10s entre abertura do formulário e submissão
    - reCAPTCHA v3: score >= 0.3
    - Validação backend: NIF, email, campos obrigatórios
    """
    permission_classes = [AllowAny]
    parser_classes = [MultiPartParser, FormParser]
    throttle_classes = [InscricaoThrottle]

    def post(self, request):
        from accounts.models import Tenant
        from decimal import Decimal, InvalidOperation

        data = request.data
        ip = self._get_client_ip(request)

        # ── 1. Honeypot check ──
        honeypot = data.get('website', '')
        if honeypot:
            logger.warning('Honeypot triggered from IP %s', ip)
            # Return 200 to not reveal the trap
            return Response(
                {'id': 0, 'nome_artistico': ''},
                status=status.HTTP_201_CREATED,
            )

        # ── 2. Minimum time check (10 seconds) ──
        form_ts = data.get('_form_timestamp', '')
        if form_ts:
            try:
                elapsed = time.time() - float(form_ts)
                if elapsed < 10:
                    logger.warning('Form submitted too fast (%.1fs) from IP %s', elapsed, ip)
                    return Response(
                        {'id': 0, 'nome_artistico': ''},
                        status=status.HTTP_201_CREATED,
                    )
            except (ValueError, TypeError):
                pass

        # ── 3. reCAPTCHA v3 verification (fail-closed) ──
        recaptcha_token = data.get('recaptcha_token', '')
        score = verify_recaptcha(recaptcha_token)
        if score is None:
            logger.warning('reCAPTCHA verification failed (None) from IP %s', ip)
            return Response(
                {'error': 'Verificação de segurança falhou. Tente novamente.'},
                status=status.HTTP_403_FORBIDDEN,
            )
        if score < 0.3:
            logger.warning('reCAPTCHA low score (%.2f) from IP %s', score, ip)
            return Response(
                {'error': 'Verificação de segurança falhou. Tente novamente.'},
                status=status.HTTP_403_FORBIDDEN,
            )

        # ── 4. Backend validation ──
        errors = {}
        nome = str(data.get('nome_completo', '')).strip()
        if not nome:
            errors['nome_completo'] = 'Nome completo é obrigatório.'

        email = str(data.get('email', '')).strip()
        if not email or not re.match(r'^[^\s@]+@[^\s@]+\.[^\s@]+$', email):
            errors['email'] = 'Email inválido.'

        nif = str(data.get('nif', '')).strip()
        if nif and not re.match(r'^\d{9}$', nif):
            errors['nif'] = 'NIF deve ter exatamente 9 dígitos.'

        telemovel = str(data.get('telemovel', '')).strip()
        if not telemovel:
            errors['telemovel'] = 'Telemóvel é obrigatório.'

        if errors:
            return Response(
                {'errors': errors},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # ── 5. Create inscription ──
        try:
            tenant = Tenant.objects.first()
        except Exception:
            return Response(
                {'error': 'Agência não configurada.'},
                status=status.HTTP_500_INTERNAL_SERVER_ERROR,
            )

        # Construir dicionário com campos diretos do modelo
        fields = {'tenant': tenant, 'status': 'pending'}
        for campo in CAMPOS_USERINFO:
            val = data.get(campo, '')
            if campo in CAMPOS_BOOL:
                fields[campo] = str(val).lower() in ('true', '1', 'yes', 'on')
            elif campo in CAMPOS_DECIMAL:
                try:
                    fields[campo] = Decimal(str(val)) if val else None
                except InvalidOperation:
                    fields[campo] = None
            else:
                fields[campo] = str(val).strip() if val else ''

        # Fotos e assinatura
        ALLOWED_IMAGE_EXTENSIONS = {'.jpg', '.jpeg', '.png', '.gif', '.webp'}
        ALLOWED_IMAGE_MIMES = {'image/jpeg', 'image/png', 'image/gif', 'image/webp'}

        for foto_key in CAMPOS_FOTOS:
            if foto_key in request.FILES:
                f = request.FILES[foto_key]
                # Validate file size (max 5MB)
                if f.size > 5 * 1024 * 1024:
                    return Response(
                        {'error': f'Ficheiro {foto_key} excede 5MB.'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                # Validate file extension
                import os as _os
                ext = _os.path.splitext(f.name)[1].lower()
                if ext not in ALLOWED_IMAGE_EXTENSIONS:
                    return Response(
                        {'error': f'Ficheiro {foto_key}: extensão {ext} não permitida. Use JPG, PNG, GIF ou WebP.'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                # Validate MIME type
                if f.content_type not in ALLOWED_IMAGE_MIMES:
                    return Response(
                        {'error': f'Ficheiro {foto_key}: tipo {f.content_type} não permitido.'},
                        status=status.HTTP_400_BAD_REQUEST,
                    )
                fields[foto_key] = f

        # Calcular idade a partir da data de nascimento
        idade = calcular_idade(fields.get('data_nascimento'))
        if idade is not None:
            fields['idade'] = idade

        try:
            obj = UserInfo.objects.create(**fields)
        except Exception as e:
            logger.error('Inscription creation error from IP %s: %s', ip, e)
            return Response(
                {'error': 'Erro ao criar inscrição. Tente novamente.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # Registos relacionados
        for nome in data.getlist('idiomas_falas'):
            nome = nome.strip()
            if nome:
                Idioma.objects.create(user_info=obj, nome=nome)

        for tipo in data.getlist('habilidades_danca'):
            tipo = tipo.strip()
            if tipo:
                HabilidadeDanca.objects.create(user_info=obj, tipo=tipo)

        for tipo in data.getlist('habilidades_desporto'):
            tipo = tipo.strip()
            if tipo:
                HabilidadeDesporto.objects.create(user_info=obj, tipo=tipo)

        for tipo in data.getlist('habilidades_luta'):
            tipo = tipo.strip()
            if tipo:
                HabilidadeLuta.objects.create(user_info=obj, tipo=tipo)

        for instrumento in data.getlist('habilidades_musica'):
            instrumento = instrumento.strip()
            if instrumento:
                HabilidadeMusica.objects.create(user_info=obj, instrumento=instrumento)

        for tipo in data.getlist('habilidades_outros'):
            tipo = tipo.strip()
            if tipo:
                HabilidadeOutros.objects.create(user_info=obj, tipo=tipo)

        # Guardar listas concatenadas para pesquisa rápida
        obj.lista_idiomas = ', '.join(n.strip() for n in data.getlist('idiomas_falas') if n.strip())
        obj.lista_lutas = ', '.join(t.strip() for t in data.getlist('habilidades_luta') if t.strip())
        obj.lista_dancas = ', '.join(t.strip() for t in data.getlist('habilidades_danca') if t.strip())
        obj.lista_desportos = ', '.join(t.strip() for t in data.getlist('habilidades_desporto') if t.strip())
        obj.lista_musica = ', '.join(t.strip() for t in data.getlist('habilidades_musica') if t.strip())
        obj.lista_outras_habilidades = ', '.join(t.strip() for t in data.getlist('habilidades_outros') if t.strip())
        obj.save(update_fields=[
            'lista_idiomas', 'lista_lutas', 'lista_dancas',
            'lista_desportos', 'lista_musica', 'lista_outras_habilidades',
        ])

        logger.info('New inscription from IP %s: %s (id=%s)', ip, obj.nome_completo, obj.id)
        return Response(
            {'id': obj.id, 'nome_artistico': obj.nome_artistico},
            status=status.HTTP_201_CREATED,
        )

    @staticmethod
    def _get_client_ip(request):
        xff = request.META.get('HTTP_X_FORWARDED_FOR')
        if xff:
            return xff.split(',')[0].strip()
        return request.META.get('REMOTE_ADDR', 'unknown')


# ── EmailLog ────────────────────────────────────────────────────────────────

class EmailLogPagination(PageNumberPagination):
    page_size = 25
    page_size_query_param = 'page_size'
    max_page_size = 100


class EmailLogViewSet(viewsets.ReadOnlyModelViewSet):
    """
    GET /api/talents/emails/historico/
    Listagem paginada de emails enviados com filtros.
    """
    serializer_class = EmailLogSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = EmailLogPagination

    def get_queryset(self):
        user = self.request.user
        if user.is_superuser:
            qs = EmailLog.objects.select_related('agenciado', 'proposta').all()
        elif hasattr(user, 'profile'):
            qs = EmailLog.objects.select_related('agenciado', 'proposta').filter(
                agenciado__tenant=user.profile.tenant,
            )
        else:
            return EmailLog.objects.none()

        params = self.request.query_params

        # Filtro por tipo
        tipo = params.get('tipo')
        if tipo in ('financeiro', 'geral'):
            qs = qs.filter(tipo=tipo)

        # Filtro por agenciado
        agenciado_id = params.get('agenciado')
        if agenciado_id:
            qs = qs.filter(agenciado_id=agenciado_id)

        # Filtro por proposta
        proposta_id = params.get('proposta')
        if proposta_id:
            qs = qs.filter(proposta_id=proposta_id)

        # Filtro por data
        data_inicio = params.get('data_inicio')
        if data_inicio:
            qs = qs.filter(enviado_em__date__gte=data_inicio)
        data_fim = params.get('data_fim')
        if data_fim:
            qs = qs.filter(enviado_em__date__lte=data_fim)

        # Search
        search = params.get('search', '').strip()
        if search:
            from django.db.models import Q
            qs = qs.filter(
                Q(agenciado__nome_artistico__icontains=search)
                | Q(agenciado__nome_completo__icontains=search)
                | Q(email_destino__icontains=search)
                | Q(proposta__nome__icontains=search)
                | Q(assunto__icontains=search)
            )

        return qs