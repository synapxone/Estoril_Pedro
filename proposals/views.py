import logging

from rest_framework import viewsets, filters, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated
from django_filters.rest_framework import DjangoFilterBackend
from accounts.permissions import ModulePermission, IsAdminRole
from accounts.audit import AuditLogMixin
from backend.cache_utils import cached_response, set_cached_response, invalidate_tenant_cache, get_tenant_id
from .models import PropostaFig, DiaFilmagem, CrowdDia, AgenciadoDia, AgenciadoHoraExtra, CrowdHoraExtra, NotaProposta, EmailPropostaData, FaturaCliente


def _invalidate_proposta_cache(request, tenant_id=None):
    """Invalida caches de propostas (list + financeiro) para o tenant."""
    tid = tenant_id or get_tenant_id(request)
    if tid:
        invalidate_tenant_cache('propostas_list', tid)
        invalidate_tenant_cache('propostas_financeiro', tid)

logger = logging.getLogger(__name__)
from talents.models import PagamentoEfetuado
from .serializers import (
    PropostaFigListSerializer, PropostaFigDetailSerializer, PropostaFigCreateUpdateSerializer,
    DiaFilmagemSerializer, DiaFilmagemCreateSerializer, CrowdDiaSerializer, AgenciadoDiaSerializer,
    AgenciadoHoraExtraSerializer, CrowdHoraExtraSerializer,
    NotaPropostaSerializer, EmailPropostaDataSerializer, FaturaClienteSerializer,
)


class PropostaFigViewSet(AuditLogMixin, viewsets.ModelViewSet):
    """
    API endpoints para Propostas
    GET /api/propostas/ - Listar todas as propostas
    POST /api/propostas/ - Criar nova proposta
    GET /api/propostas/{id}/ - Detalhes de uma proposta
    PUT /api/propostas/{id}/ - Atualizar proposta
    DELETE /api/propostas/{id}/ - Eliminar proposta
    """
    queryset = PropostaFig.objects.all()
    permission_classes = [IsAuthenticated, ModulePermission]
    module_name = 'propostas'
    audit_object_type = 'PropostaFig'
    filter_backends = [DjangoFilterBackend, filters.SearchFilter, filters.OrderingFilter]
    
    filterset_fields = ['estado']
    search_fields = ['nome', 'produtora']
    ordering_fields = ['data_criacao', 'nome']
    ordering = ['-data_criacao']
    
    def get_queryset(self):
        """Filtrar por tenant do utilizador"""
        user = self.request.user
        if user.is_superuser:
            return PropostaFig.objects.all()
        
        if hasattr(user, 'profile'):
            return PropostaFig.objects.filter(tenant=user.profile.tenant)
        return PropostaFig.objects.none()
    
    def get_serializer_class(self):
        """Usar serializer diferente conforme a ação"""
        if self.action == 'list':
            return PropostaFigListSerializer
        elif self.action in ['create', 'update', 'partial_update']:
            return PropostaFigCreateUpdateSerializer
        return PropostaFigDetailSerializer

    def list(self, request, *args, **kwargs):
        """Listagem com cache tenant-aware (5 min TTL)."""
        hit, data_or_key = cached_response('propostas_list', request, timeout=300)
        if hit:
            return Response(data_or_key)
        response = super().list(request, *args, **kwargs)
        if response.status_code == 200:
            set_cached_response(data_or_key, response.data, timeout=300)
        return response

    def perform_create(self, serializer):
        """Auto-define o tenant a partir do perfil do utilizador."""
        user = self.request.user
        if hasattr(user, 'profile'):
            serializer.save(tenant=user.profile.tenant)
        elif user.is_superuser:
            from accounts.models import Tenant
            tenant = serializer.validated_data.get('tenant') or Tenant.objects.order_by('id').first()
            serializer.save(tenant=tenant)
        else:
            serializer.save()

        # Audit log — chamado manualmente porque o save() acima não
        # passa por super().perform_create(), contornando o AuditLogMixin.
        instance = serializer.instance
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

        _invalidate_proposta_cache(self.request, serializer.instance.tenant_id)

    def perform_update(self, serializer):
        super().perform_update(serializer)
        _invalidate_proposta_cache(self.request, serializer.instance.tenant_id)

    def perform_destroy(self, instance):
        tid = instance.tenant_id
        super().perform_destroy(instance)
        _invalidate_proposta_cache(self.request, tid)

    @action(detail=True, methods=['post'])
    def add_dia_filmagem(self, request, pk=None):
        """Adicionar dia de filmagem à proposta (suporta número ilimitado de dias)."""
        proposta = self.get_object()
        serializer = DiaFilmagemCreateSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(proposta=proposta)
            instance = serializer.instance
            from accounts.audit import create_audit_log, _serialize_instance, _build_create_detalhe
            create_audit_log(
                user=request.user,
                acao='criar',
                modulo='propostas',
                objeto_tipo='DiaFilmagem',
                objeto_id=instance.pk,
                objeto_descricao=f"Dia {instance.numero_dia} — {proposta.nome}",
                dados_novos=_serialize_instance(instance),
                request=request,
                detalhe=_build_create_detalhe(instance, 'DiaFilmagem'),
            )
            _invalidate_proposta_cache(request, proposta.tenant_id)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    @action(detail=True, methods=['post'])
    def add_nota(self, request, pk=None):
        """Adicionar nota à proposta"""
        proposta = self.get_object()
        serializer = NotaPropostaSerializer(data=request.data)
        if serializer.is_valid():
            serializer.save(proposta=proposta, criado_por=request.user)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)
    
    @action(detail=True, methods=['get'])
    def stats(self, request, pk=None):
        """Estatísticas da proposta"""
        proposta = self.get_object()
        total_agenciados = AgenciadoDia.objects.filter(
            dia_filmagem__proposta=proposta
        ).values('user_info').distinct().count()

        return Response({
            'total_dias': proposta.dias_filmagem.count(),
            'total_agenciados': total_agenciados,
            'agenciados_confirmados': AgenciadoDia.objects.filter(
                dia_filmagem__proposta=proposta,
                foi_filmagem=True
            ).count(),
        })

    @action(detail=True, methods=['get'])
    def financeiro(self, request, pk=None):
        """Dados financeiros completos da proposta, calculados a partir dos registos normalizados."""
        hit, data_or_key = cached_response('propostas_financeiro', request, timeout=300, extra=str(pk))
        if hit:
            return Response(data_or_key)

        proposta = self.get_object()

        def to_f(val):
            """Converte qualquer valor (Decimal, str, None) para float."""
            if val is None:
                return 0.0
            try:
                return float(val)
            except (ValueError, TypeError):
                return 0.0

        # ── Mapa de pagamentos por agenciado (uma única query) ──
        bubble_id = proposta.unique_id_bubble
        all_ag_ids = set(
            AgenciadoDia.objects
            .filter(dia_filmagem__proposta=proposta)
            .values_list('user_info_id', flat=True)
        )
        pagamento_map = {}  # user_info_id → {foi_pago, data_pagamento, id_pagamento}
        if bubble_id and all_ag_ids:
            pagamentos = PagamentoEfetuado.objects.filter(
                user_info_id__in=all_ag_ids,
                propostas_a_pagar__contains=bubble_id,
            )
            for pag in pagamentos:
                uid = pag.user_info_id
                if uid not in pagamento_map or (pag.data_pagamento and (
                    not pagamento_map[uid]['data_pagamento'] or
                    str(pag.data_pagamento) > pagamento_map[uid]['data_pagamento']
                )):
                    pagamento_map[uid] = {
                        'foi_pago': True,
                        'data_pagamento': str(pag.data_pagamento) if pag.data_pagamento else None,
                        'id_pagamento': pag.id,
                    }

        dias_out = []
        for dia in proposta.dias_filmagem.prefetch_related(
            'agenciados__user_info',
            'crowds__user_info',
            'horas_extra_agenciados__user_info',
            'horas_extra_crowds__user_info',
        ).order_by('numero_dia'):

            # ── Agenciados
            agenciados_list = []
            for ag in dia.agenciados.all():
                nome = ag.user_info.nome_artistico or ag.user_info.nome_completo
                out = to_f(ag.cachet_agenciado)
                em = to_f(ag.cachet_em_tipo_1)
                pag_info = pagamento_map.get(ag.user_info_id, {
                    'foi_pago': False, 'data_pagamento': None, 'id_pagamento': None,
                })
                agenciados_list.append({
                    'user_info_id': ag.user_info_id,
                    'nome': nome,
                    'cachet_out': out,
                    'cachet_em': em,
                    'lucro': em - out,
                    'foi_filmagem': ag.foi_filmagem,
                    'foi_pago': pag_info['foi_pago'],
                    'data_pagamento': pag_info['data_pagamento'],
                    'id_pagamento': pag_info['id_pagamento'],
                })

            # ── Crowds
            crowds_list = []
            for cr in dia.crowds.all():
                nome = cr.user_info.nome_artistico or cr.user_info.nome_completo
                out = to_f(cr.cachet_crowd)
                em = to_f(cr.cachet_em)
                crowds_list.append({
                    'user_info_id': cr.user_info_id,
                    'nome': nome,
                    'cachet_out': out,
                    'cachet_em': em,
                    'lucro': em - out,
                })

            # ── Horas extra agenciados
            em_rate_ag = to_f(dia.valor_hora_extra_em)
            he_ag_list = []
            for he in dia.horas_extra_agenciados.all():
                nome = he.user_info.nome_artistico or he.user_info.nome_completo
                horas = to_f(he.numero_horas_extra)
                v_out = to_f(he.valor_hora_extra)
                total_out = horas * v_out
                total_em = horas * em_rate_ag
                he_ag_list.append({
                    'user_info_id': he.user_info_id,
                    'nome': nome,
                    'numero_horas': horas,
                    'valor_hora_out': v_out,
                    'valor_hora_em': em_rate_ag,
                    'total_out': total_out,
                    'total_em': total_em,
                    'lucro': total_em - total_out,
                })

            # ── Horas extra crowds
            em_rate_cr = to_f(dia.valor_hora_extra_crowd_em)
            he_cr_list = []
            for he in dia.horas_extra_crowds.all():
                nome = he.user_info.nome_artistico or he.user_info.nome_completo
                horas = to_f(he.numero_horas_extra)
                v_out = to_f(he.valor_hora_extra)
                total_out = horas * v_out
                total_em = horas * em_rate_cr
                he_cr_list.append({
                    'user_info_id': he.user_info_id,
                    'nome': nome,
                    'numero_horas': horas,
                    'valor_hora_out': v_out,
                    'valor_hora_em': em_rate_cr,
                    'total_out': total_out,
                    'total_em': total_em,
                    'lucro': total_em - total_out,
                })

            dias_out.append({
                'id': dia.id,
                'numero_dia': dia.numero_dia,
                'data_filmagem': str(dia.data_filmagem) if dia.data_filmagem else None,
                'tipo': dia.tipo,
                'cachet_agenciado_dia': to_f(dia.cachet_agenciado),
                'cachet_em_dia': to_f(dia.cachet_em),
                'cachet_crowd_dia': to_f(dia.cachet_crowd),
                'cachet_crowd_em_dia': to_f(dia.cachet_crowd_em),
                'agenciados': agenciados_list,
                'crowds': crowds_list,
                'horas_extra_agenciados': he_ag_list,
                'horas_extra_crowds': he_cr_list,
            })

        # ── Totais por secção
        def sec_totals(items_key, sub_out_key, sub_em_key):
            out = sum(item[sub_out_key] for dia in dias_out for item in dia[items_key])
            em = sum(item[sub_em_key] for dia in dias_out for item in dia[items_key])
            return {'total_out': out, 'total_em': em, 'lucro': em - out}

        tot_ag = sec_totals('agenciados', 'cachet_out', 'cachet_em')
        tot_cr = sec_totals('crowds', 'cachet_out', 'cachet_em')
        tot_he_ag = sec_totals('horas_extra_agenciados', 'total_out', 'total_em')
        tot_he_cr = sec_totals('horas_extra_crowds', 'total_out', 'total_em')

        total_out = tot_ag['total_out'] + tot_cr['total_out'] + tot_he_ag['total_out'] + tot_he_cr['total_out']
        total_em = tot_ag['total_em'] + tot_cr['total_em'] + tot_he_ag['total_em'] + tot_he_cr['total_em']

        # ── Faturas do cliente ──
        faturas = proposta.faturas_cliente.all().order_by('criado_em')
        faturas_data = [{
            'id': f.id,
            'numero_fatura': f.numero_fatura,
            'data_emissao': str(f.data_emissao),
            'valor_sem_iva': float(f.valor_sem_iva),
            'taxa_iva': f.taxa_iva,
            'valor_iva': float(f.valor_iva),
            'valor_total': float(f.valor_total),
        } for f in faturas]

        totais_faturas = {
            'total_sem_iva': sum(f['valor_sem_iva'] for f in faturas_data),
            'total_iva': sum(f['valor_iva'] for f in faturas_data),
            'total_com_iva': sum(f['valor_total'] for f in faturas_data),
        }

        response_data = {
            'proposta': {
                'id': proposta.id,
                'nome': proposta.nome,
                'produtora': proposta.produtora,
                'estado': proposta.estado,
                'data_criacao': str(proposta.data_criacao_original or proposta.data_criacao)[:10],
            },
            'dias': dias_out,
            'totais_agenciados': tot_ag,
            'totais_crowds': tot_cr,
            'totais_horas_extra_agenciados': tot_he_ag,
            'totais_horas_extra_crowds': tot_he_cr,
            'totais_gerais': {
                'total_out': total_out,
                'total_em': total_em,
                'lucro': total_em - total_out,
            },
            'faturas_cliente': faturas_data,
            'totais_faturas_cliente': totais_faturas,
            'tem_agenciados': any(dia['agenciados'] for dia in dias_out),
            'tem_crowds': any(dia['crowds'] for dia in dias_out),
            'tem_horas_extra_agenciados': any(dia['horas_extra_agenciados'] for dia in dias_out),
            'tem_horas_extra_crowds': any(dia['horas_extra_crowds'] for dia in dias_out),
        }
        set_cached_response(data_or_key, response_data, timeout=300)
        return Response(response_data)


class DiaFilmagemViewSet(AuditLogMixin, viewsets.ModelViewSet):
    """API endpoints para Dias de Filmagem"""
    queryset = DiaFilmagem.objects.all()
    serializer_class = DiaFilmagemSerializer
    permission_classes = [IsAuthenticated, ModulePermission]
    module_name = 'propostas'
    audit_object_type = 'DiaFilmagem'

    def get_queryset(self):
        user = self.request.user
        if user.is_superuser:
            return DiaFilmagem.objects.all()
        if hasattr(user, 'profile'):
            return DiaFilmagem.objects.filter(proposta__tenant=user.profile.tenant)
        return DiaFilmagem.objects.none()

    def _invalidate_dia(self, dia):
        tid = dia.proposta.tenant_id if dia.proposta_id else None
        _invalidate_proposta_cache(self.request, tid)

    def perform_create(self, serializer):
        super().perform_create(serializer)
        self._invalidate_dia(serializer.instance)

    def perform_update(self, serializer):
        super().perform_update(serializer)
        self._invalidate_dia(serializer.instance)

    def perform_destroy(self, instance):
        tid = instance.proposta.tenant_id if instance.proposta_id else None
        super().perform_destroy(instance)
        _invalidate_proposta_cache(self.request, tid)

    @action(detail=True, methods=['post'])
    def add_agenciado(self, request, pk=None):
        """Adicionar agenciado a um dia"""
        dia = self.get_object()
        data = request.data.copy()
        data['dia_filmagem'] = dia.id

        serializer = AgenciadoDiaSerializer(data=data)
        if serializer.is_valid():
            serializer.save()
            self._invalidate_dia(dia)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['post'])
    def add_crowd(self, request, pk=None):
        """Adicionar crowd a um dia"""
        dia = self.get_object()
        data = request.data.copy()
        data['dia_filmagem'] = dia.id

        serializer = CrowdDiaSerializer(data=data)
        if serializer.is_valid():
            serializer.save()
            self._invalidate_dia(dia)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['post'])
    def add_agenciado_hora_extra(self, request, pk=None):
        """Adicionar/actualizar horas extra de um agenciado num dia."""
        dia = self.get_object()
        data = {**request.data, 'dia_filmagem': dia.id}
        user_info_id = request.data.get('user_info')
        existing = AgenciadoHoraExtra.objects.filter(dia_filmagem=dia, user_info_id=user_info_id).first()
        if existing:
            serializer = AgenciadoHoraExtraSerializer(existing, data=data, partial=True)
        else:
            serializer = AgenciadoHoraExtraSerializer(data=data)
        if serializer.is_valid():
            serializer.save(dia_filmagem=dia)
            self._invalidate_dia(dia)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)

    @action(detail=True, methods=['post'])
    def add_crowd_hora_extra(self, request, pk=None):
        """Adicionar/actualizar horas extra de um crowd num dia."""
        dia = self.get_object()
        data = {**request.data, 'dia_filmagem': dia.id}
        user_info_id = request.data.get('user_info')
        existing = CrowdHoraExtra.objects.filter(dia_filmagem=dia, user_info_id=user_info_id).first()
        if existing:
            serializer = CrowdHoraExtraSerializer(existing, data=data, partial=True)
        else:
            serializer = CrowdHoraExtraSerializer(data=data)
        if serializer.is_valid():
            serializer.save(dia_filmagem=dia)
            self._invalidate_dia(dia)
            return Response(serializer.data, status=status.HTTP_201_CREATED)
        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


class AgenciadoDiaViewSet(AuditLogMixin, viewsets.ModelViewSet):
    """API endpoints para Agenciados por Dia"""
    queryset = AgenciadoDia.objects.all()
    serializer_class = AgenciadoDiaSerializer
    permission_classes = [IsAuthenticated, ModulePermission]
    module_name = 'propostas'
    audit_object_type = 'AgenciadoDia'
    filter_backends = [DjangoFilterBackend]
    filterset_fields = ['estado', 'foi_filmagem', 'is_backup']

    def get_queryset(self):
        user = self.request.user
        if user.is_superuser:
            return AgenciadoDia.objects.all()
        if hasattr(user, 'profile'):
            return AgenciadoDia.objects.filter(dia_filmagem__proposta__tenant=user.profile.tenant)
        return AgenciadoDia.objects.none()

    def _invalidate(self, instance):
        tid = instance.dia_filmagem.proposta.tenant_id if instance.dia_filmagem_id else None
        _invalidate_proposta_cache(self.request, tid)

    def perform_create(self, serializer):
        super().perform_create(serializer)
        self._invalidate(serializer.instance)

    def perform_update(self, serializer):
        super().perform_update(serializer)
        self._invalidate(serializer.instance)

    def perform_destroy(self, instance):
        tid = instance.dia_filmagem.proposta.tenant_id if instance.dia_filmagem_id else None
        super().perform_destroy(instance)
        _invalidate_proposta_cache(self.request, tid)

    @action(detail=True, methods=['post'])
    def marcar_presente(self, request, pk=None):
        """Marcar agenciado como presente na filmagem"""
        agenciado_dia = self.get_object()
        agenciado_dia.foi_filmagem = True
        agenciado_dia.estado = 'foi_filmagem'
        agenciado_dia.save()
        self._invalidate(agenciado_dia)
        serializer = self.get_serializer(agenciado_dia)
        return Response(serializer.data)


class CrowdDiaViewSet(AuditLogMixin, viewsets.ModelViewSet):
    """API endpoints para Crowds por Dia"""
    queryset = CrowdDia.objects.all()
    serializer_class = CrowdDiaSerializer
    permission_classes = [IsAuthenticated, ModulePermission]
    module_name = 'propostas'
    audit_object_type = 'CrowdDia'

    def get_queryset(self):
        user = self.request.user
        if user.is_superuser:
            return CrowdDia.objects.all()
        if hasattr(user, 'profile'):
            return CrowdDia.objects.filter(dia_filmagem__proposta__tenant=user.profile.tenant)
        return CrowdDia.objects.none()

    def _invalidate(self, instance):
        tid = instance.dia_filmagem.proposta.tenant_id if instance.dia_filmagem_id else None
        _invalidate_proposta_cache(self.request, tid)

    def perform_create(self, serializer):
        super().perform_create(serializer)
        self._invalidate(serializer.instance)

    def perform_update(self, serializer):
        super().perform_update(serializer)
        self._invalidate(serializer.instance)

    def perform_destroy(self, instance):
        tid = instance.dia_filmagem.proposta.tenant_id if instance.dia_filmagem_id else None
        super().perform_destroy(instance)
        _invalidate_proposta_cache(self.request, tid)


class NotaPropostaViewSet(AuditLogMixin, viewsets.ModelViewSet):
    """API endpoints para Notas de Propostas"""
    queryset = NotaProposta.objects.all()
    serializer_class = NotaPropostaSerializer
    permission_classes = [IsAuthenticated, ModulePermission]
    module_name = 'propostas'
    audit_object_type = 'NotaProposta'

    def get_queryset(self):
        user = self.request.user
        if user.is_superuser:
            return NotaProposta.objects.all()
        if hasattr(user, 'profile'):
            return NotaProposta.objects.filter(proposta__tenant=user.profile.tenant)
        return NotaProposta.objects.none()


class EmailPropostaDataViewSet(AuditLogMixin, viewsets.ModelViewSet):
    """API endpoints para Histórico de Emails"""
    queryset = EmailPropostaData.objects.all()
    serializer_class = EmailPropostaDataSerializer
    permission_classes = [IsAuthenticated, ModulePermission]
    module_name = 'propostas'
    audit_object_type = 'EmailPropostaData'

    def get_queryset(self):
        user = self.request.user
        if user.is_superuser:
            return EmailPropostaData.objects.all()
        if hasattr(user, 'profile'):
            return EmailPropostaData.objects.filter(proposta__tenant=user.profile.tenant)
        return EmailPropostaData.objects.none()


class AgenciadoHoraExtraViewSet(AuditLogMixin, viewsets.ModelViewSet):
    """CRUD para horas extra de agenciados."""
    queryset = AgenciadoHoraExtra.objects.select_related('user_info').all()
    serializer_class = AgenciadoHoraExtraSerializer
    permission_classes = [IsAuthenticated, ModulePermission]
    module_name = 'propostas'
    audit_object_type = 'AgenciadoHoraExtra'

    def get_queryset(self):
        user = self.request.user
        if user.is_superuser:
            return AgenciadoHoraExtra.objects.select_related('user_info').all()
        if hasattr(user, 'profile'):
            return AgenciadoHoraExtra.objects.select_related('user_info').filter(
                dia_filmagem__proposta__tenant=user.profile.tenant
            )
        return AgenciadoHoraExtra.objects.none()

    def _invalidate(self, instance):
        tid = instance.dia_filmagem.proposta.tenant_id if instance.dia_filmagem_id else None
        _invalidate_proposta_cache(self.request, tid)

    def perform_create(self, serializer):
        super().perform_create(serializer)
        self._invalidate(serializer.instance)

    def perform_update(self, serializer):
        super().perform_update(serializer)
        self._invalidate(serializer.instance)

    def perform_destroy(self, instance):
        tid = instance.dia_filmagem.proposta.tenant_id if instance.dia_filmagem_id else None
        super().perform_destroy(instance)
        _invalidate_proposta_cache(self.request, tid)


class CrowdHoraExtraViewSet(AuditLogMixin, viewsets.ModelViewSet):
    """CRUD para horas extra de crowds."""
    queryset = CrowdHoraExtra.objects.select_related('user_info').all()
    serializer_class = CrowdHoraExtraSerializer
    permission_classes = [IsAuthenticated, ModulePermission]
    module_name = 'propostas'
    audit_object_type = 'CrowdHoraExtra'

    def get_queryset(self):
        user = self.request.user
        if user.is_superuser:
            return CrowdHoraExtra.objects.select_related('user_info').all()
        if hasattr(user, 'profile'):
            return CrowdHoraExtra.objects.select_related('user_info').filter(
                dia_filmagem__proposta__tenant=user.profile.tenant
            )
        return CrowdHoraExtra.objects.none()

    def _invalidate(self, instance):
        tid = instance.dia_filmagem.proposta.tenant_id if instance.dia_filmagem_id else None
        _invalidate_proposta_cache(self.request, tid)

    def perform_create(self, serializer):
        super().perform_create(serializer)
        self._invalidate(serializer.instance)

    def perform_update(self, serializer):
        super().perform_update(serializer)
        self._invalidate(serializer.instance)

    def perform_destroy(self, instance):
        tid = instance.dia_filmagem.proposta.tenant_id if instance.dia_filmagem_id else None
        super().perform_destroy(instance)
        _invalidate_proposta_cache(self.request, tid)


class FaturaClienteViewSet(viewsets.ModelViewSet):
    """CRUD para faturas do cliente. Leitura para todos, escrita apenas admin."""
    queryset = FaturaCliente.objects.all()
    serializer_class = FaturaClienteSerializer

    def get_permissions(self):
        if self.action in ('create', 'update', 'partial_update', 'destroy'):
            return [IsAuthenticated(), IsAdminRole()]
        return [IsAuthenticated()]

    def get_queryset(self):
        user = self.request.user
        if user.is_superuser:
            qs = FaturaCliente.objects.all()
        elif hasattr(user, 'profile'):
            qs = FaturaCliente.objects.filter(tenant=user.profile.tenant)
        else:
            qs = FaturaCliente.objects.none()

        proposta_id = self.request.query_params.get('proposta_id')
        if proposta_id:
            qs = qs.filter(proposta_id=proposta_id)
        return qs

    def perform_create(self, serializer):
        user = self.request.user
        tenant = user.profile.tenant if hasattr(user, 'profile') else None
        serializer.save(tenant=tenant, criado_por=user)
        _invalidate_proposta_cache(self.request, serializer.instance.tenant_id)

    def perform_update(self, serializer):
        super().perform_update(serializer)
        _invalidate_proposta_cache(self.request, serializer.instance.tenant_id)

    def perform_destroy(self, instance):
        tid = instance.tenant_id
        super().perform_destroy(instance)
        _invalidate_proposta_cache(self.request, tid)