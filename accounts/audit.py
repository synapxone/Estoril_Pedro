"""
AuditLogMixin para ViewSets DRF + utilitários de auditoria.

Regista automaticamente criação, atualização e eliminação de objectos.
"""
from decimal import Decimal
from django.db.models.fields.files import FieldFile
from django.forms.models import model_to_dict
from .permissions_models import AuditLog


# ---------------------------------------------------------------------------
# Mapeamento de nomes de campos para labels legíveis (PT)
# ---------------------------------------------------------------------------
FIELD_LABELS = {
    # PropostaFig
    'nome': 'Nome',
    'produtora': 'Produtora',
    'descricao': 'Descrição',
    'estado': 'Estado',
    'cachet_agenciado': 'Cachet Agenciado',
    'cachet_em_tipo_1': 'Cachet EM Tipo 1',
    'cachet_em_tipo_2': 'Cachet EM Tipo 2',
    'data_pagamento': 'Data do Pagamento',
    'observacoes_financeiro': 'Observações Financeiro',
    'email_enviado': 'Email Enviado',
    # PagamentoEfetuado
    'valor': 'Valor',
    'data_pagamento': 'Data do Pagamento',
    'nome_rv': 'Nome RV',
    'numero_rv': 'Número RV',
    'data_rv': 'Data RV',
    'propostas_a_pagar': 'Propostas a Pagar',
    'email_usuario': 'Email Usuário',
    # UserInfo
    'nome_artistico': 'Nome Artístico',
    'nome_completo': 'Nome Completo',
    'email': 'Email',
    'telefone': 'Telefone',
    'nif': 'NIF',
    'iban': 'IBAN',
    'morada': 'Morada',
    'genero': 'Género',
    'data_nascimento': 'Data de Nascimento',
    'nacionalidade': 'Nacionalidade',
    'altura': 'Altura',
    'peso': 'Peso',
    'cor_cabelo': 'Cor do Cabelo',
    'cor_olhos': 'Cor dos Olhos',
    'tamanho_camisa': 'Tamanho Camisa',
    'tamanho_calcas': 'Tamanho Calças',
    'tamanho_calcado': 'Tamanho Calçado',
    'status': 'Status',
    # DiaFilmagem
    'numero_dia': 'Dia Nº',
    'data_filmagem': 'Data de Filmagem',
    'cachet_em': 'Cachet EM',
    'cachet_crowd': 'Cachet Crowd',
    'cachet_crowd_em': 'Cachet Crowd EM',
    'tipo': 'Tipo',
}

# Campos ignorados no diff (metadados internos)
DIFF_IGNORE_FIELDS = {'id', 'tenant', 'created_at', 'updated_at', 'bubble_unique_id'}


def _format_value(value):
    """Formata um valor para apresentação legível."""
    if value is None or value == '':
        return '(vazio)'
    if isinstance(value, bool):
        return 'Sim' if value else 'Não'
    if isinstance(value, (Decimal, float)):
        return f'€{value}'
    return str(value)


def _build_create_detalhe(instance, audit_object_type):
    """Constrói detalhe legível para criações."""
    tipo = audit_object_type
    lines = []

    if tipo == 'PropostaFig':
        nome = getattr(instance, 'nome', '')
        produtora = getattr(instance, 'produtora', '')
        estado = getattr(instance, 'estado', '')
        lines.append(f"Criou proposta '{nome}'")
        if produtora:
            lines.append(f"Produtora: {produtora}")
        if estado:
            lines.append(f"Estado: {estado}")

    elif tipo == 'PagamentoEfetuado':
        valor = getattr(instance, 'valor', None)
        agenciado = ''
        if hasattr(instance, 'user_info') and instance.user_info:
            agenciado = (getattr(instance.user_info, 'nome_artistico', '') or
                         getattr(instance.user_info, 'nome_completo', '') or
                         str(instance.user_info))
        numero_rv = getattr(instance, 'numero_rv', '')
        data_rv = getattr(instance, 'data_rv', '')
        propostas = getattr(instance, 'propostas_a_pagar', '')

        lines.append(f"Registou pagamento de €{valor or 0}")
        if agenciado:
            lines.append(f"Agenciado: {agenciado}")
        if numero_rv:
            lines.append(f"RV: {numero_rv}")
        if data_rv:
            lines.append(f"Data RV: {data_rv}")
        if propostas:
            lines.append(f"Propostas: {propostas}")

    elif tipo == 'DiaFilmagem':
        numero = getattr(instance, 'numero_dia', '')
        data = getattr(instance, 'data_filmagem', '')
        cachet = getattr(instance, 'cachet_agenciado', None)
        cachet_em = getattr(instance, 'cachet_em', None)
        tipo_dia = getattr(instance, 'tipo', '')
        proposta_nome = ''
        if hasattr(instance, 'proposta') and instance.proposta:
            proposta_nome = getattr(instance.proposta, 'nome', '')
        lines.append(f"Adicionou Dia {numero}")
        if proposta_nome:
            lines.append(f"Proposta: {proposta_nome}")
        if data:
            lines.append(f"Data: {data}")
        if tipo_dia:
            lines.append(f"Tipo: {tipo_dia}")
        if cachet is not None:
            lines.append(f"Cachet: €{cachet}")
        if cachet_em is not None:
            lines.append(f"Cachet EM: €{cachet_em}")

    elif tipo == 'UserInfo':
        nome = (getattr(instance, 'nome_artistico', '') or
                getattr(instance, 'nome_completo', ''))
        lines.append(f"Criou agenciado '{nome}'")

    else:
        desc = str(instance) if instance else tipo
        lines.append(f"Criou {tipo}: {desc}")

    return ' | '.join(lines)


def _build_update_detalhe(dados_anteriores, dados_novos, audit_object_type):
    """Constrói detalhe legível com diff campo-a-campo para edições."""
    changes = []
    all_keys = set(list(dados_anteriores.keys()) + list(dados_novos.keys()))

    for key in sorted(all_keys):
        if key in DIFF_IGNORE_FIELDS:
            continue
        old_val = dados_anteriores.get(key)
        new_val = dados_novos.get(key)
        # Normalizar para comparação
        old_str = str(old_val) if old_val is not None else ''
        new_str = str(new_val) if new_val is not None else ''
        if old_str != new_str:
            label = FIELD_LABELS.get(key, key)
            changes.append(f"{label}: {_format_value(old_val)} → {_format_value(new_val)}")

    if not changes:
        return 'Edição sem alterações visíveis'

    header = f"Editou {audit_object_type}"
    return header + ' | ' + ' | '.join(changes)


def _build_destroy_detalhe(instance, audit_object_type):
    """Constrói detalhe legível para eliminações."""
    desc = str(instance) if instance else ''
    obj_id = getattr(instance, 'pk', None)
    return f"ELIMINADO — {audit_object_type}: {desc} (ID: {obj_id}) — Snapshot completo guardado"


def get_client_ip(request):
    """Extrai IP real do request (suporta proxy headers)."""
    x_forwarded = request.META.get('HTTP_X_FORWARDED_FOR')
    if x_forwarded:
        return x_forwarded.split(',')[0].strip()
    return request.META.get('REMOTE_ADDR')


def get_user_agent(request):
    return request.META.get('HTTP_USER_AGENT', '')


def create_audit_log(user, acao, modulo, objeto_tipo='', objeto_id=None,
                     objeto_descricao='', dados_anteriores=None,
                     dados_novos=None, request=None, detalhe=''):
    """Cria um registo de auditoria."""
    tenant = None
    colaborador_nome = ''

    if user and hasattr(user, 'profile'):
        tenant = user.profile.tenant
        colaborador_nome = user.get_full_name() or user.username

    ip = get_client_ip(request) if request else None
    ua = get_user_agent(request) if request else ''

    AuditLog.objects.create(
        colaborador=user,
        colaborador_nome=colaborador_nome,
        tenant=tenant,
        acao=acao,
        modulo=modulo,
        objeto_tipo=objeto_tipo,
        objeto_id=objeto_id,
        objeto_descricao=str(objeto_descricao)[:500],
        dados_anteriores=dados_anteriores or {},
        dados_novos=dados_novos or {},
        ip_address=ip,
        user_agent=ua,
        detalhe=detalhe,
    )


def _serialize_instance(instance):
    """Converte model instance para dict serializável para JSON."""
    try:
        data = model_to_dict(instance)
        # Converter valores não-JSON-serializáveis para string
        for key, value in data.items():
            if isinstance(value, FieldFile):
                data[key] = value.name if value.name else None
            elif isinstance(value, Decimal):
                data[key] = float(value)
            elif hasattr(value, 'isoformat'):
                data[key] = value.isoformat()
            elif hasattr(value, 'pk'):
                data[key] = value.pk
            elif isinstance(value, (list, set)):
                data[key] = [
                    item.pk if hasattr(item, 'pk') else str(item)
                    for item in value
                ]
        return data
    except Exception:
        return {'id': getattr(instance, 'pk', None)}


class AuditLogMixin:
    """
    Mixin para ViewSets DRF que regista automaticamente ações CRUD.

    Requer no ViewSet:
        module_name      = 'agenciados'
        audit_object_type = 'UserInfo'

    MRO: AuditLogMixin antes de ModelViewSet.
    """

    def _get_object_description(self, instance):
        """Tenta obter descrição legível do objecto."""
        for attr in ('__str__', 'nome', 'nome_artistico', 'titulo', 'nome_completo'):
            if attr == '__str__':
                try:
                    return str(instance)
                except Exception:
                    continue
            val = getattr(instance, attr, None)
            if val:
                return str(val)
        return f"{instance.__class__.__name__} #{instance.pk}"

    def perform_create(self, serializer):
        super().perform_create(serializer)
        instance = serializer.instance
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
        instance = serializer.instance
        dados_anteriores = _serialize_instance(instance)
        super().perform_update(serializer)
        instance.refresh_from_db()
        dados_novos = _serialize_instance(instance)
        obj_type = getattr(self, 'audit_object_type', instance.__class__.__name__)
        create_audit_log(
            user=self.request.user,
            acao='editar',
            modulo=getattr(self, 'module_name', 'desconhecido'),
            objeto_tipo=obj_type,
            objeto_id=instance.pk,
            objeto_descricao=self._get_object_description(instance),
            dados_anteriores=dados_anteriores,
            dados_novos=dados_novos,
            request=self.request,
            detalhe=_build_update_detalhe(dados_anteriores, dados_novos, obj_type),
        )

    def perform_destroy(self, instance):
        dados_anteriores = _serialize_instance(instance)
        obj_id = instance.pk
        obj_desc = self._get_object_description(instance)
        obj_type = getattr(self, 'audit_object_type', instance.__class__.__name__)
        detalhe = _build_destroy_detalhe(instance, obj_type)
        super().perform_destroy(instance)
        create_audit_log(
            user=self.request.user,
            acao='eliminar',
            modulo=getattr(self, 'module_name', 'desconhecido'),
            objeto_tipo=obj_type,
            objeto_id=obj_id,
            objeto_descricao=obj_desc,
            dados_anteriores=dados_anteriores,
            request=self.request,
            detalhe=detalhe,
        )
