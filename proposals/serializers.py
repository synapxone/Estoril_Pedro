from rest_framework import serializers
from .models import PropostaFig, DiaFilmagem, CrowdDia, AgenciadoDia, AgenciadoHoraExtra, CrowdHoraExtra, NotaProposta, EmailPropostaData, FaturaCliente
from talents.serializers import UserInfoListSerializer


class CrowdDiaSerializer(serializers.ModelSerializer):
    user_info_nome = serializers.CharField(source='user_info.nome_artistico', read_only=True)

    class Meta:
        model = CrowdDia
        fields = ['id', 'user_info', 'user_info_nome', 'cachet_crowd', 'cachet_em', 'num_horas_extra', 'valor_horas_extra']


class AgenciadoDiaSerializer(serializers.ModelSerializer):
    user_info_nome = serializers.CharField(source='user_info.nome_artistico', read_only=True)
    user_info_foto = serializers.ImageField(source='user_info.foto_perfil', read_only=True)
    user_info_telemovel = serializers.CharField(source='user_info.telemovel', read_only=True)
    user_info_whatsapp = serializers.CharField(source='user_info.whatsapp', read_only=True)

    class Meta:
        model = AgenciadoDia
        fields = [
            'id', 'user_info', 'user_info_nome', 'user_info_foto',
            'user_info_telemovel', 'user_info_whatsapp', 'estado',
            'cachet_agenciado', 'cachet_em_tipo_1', 'cachet_em_tipo_2',
            'num_horas_extra', 'valor_horas_extra', 'is_backup', 'foi_filmagem',
            'data_adicao', 'data_atualizacao'
        ]
        read_only_fields = ['data_adicao', 'data_atualizacao']


class AgenciadoHoraExtraSerializer(serializers.ModelSerializer):
    user_info_nome = serializers.SerializerMethodField()
    valor_total = serializers.SerializerMethodField()

    def get_user_info_nome(self, obj):
        return obj.user_info.nome_artistico or obj.user_info.nome_completo

    def get_valor_total(self, obj):
        return float(obj.numero_horas_extra * obj.valor_hora_extra)

    class Meta:
        model = AgenciadoHoraExtra
        fields = ['id', 'user_info', 'user_info_nome', 'numero_horas_extra', 'valor_hora_extra', 'valor_total']


class CrowdHoraExtraSerializer(serializers.ModelSerializer):
    user_info_nome = serializers.SerializerMethodField()
    valor_total = serializers.SerializerMethodField()

    def get_user_info_nome(self, obj):
        return obj.user_info.nome_artistico or obj.user_info.nome_completo

    def get_valor_total(self, obj):
        return float(obj.numero_horas_extra * obj.valor_hora_extra)

    class Meta:
        model = CrowdHoraExtra
        fields = ['id', 'user_info', 'user_info_nome', 'numero_horas_extra', 'valor_hora_extra', 'valor_total']


class DiaFilmagemCreateSerializer(serializers.ModelSerializer):
    """Serializer para criar/atualizar dias de filmagem (sem campos nested read-only)."""

    class Meta:
        model = DiaFilmagem
        fields = [
            'id', 'numero_dia', 'data_filmagem', 'data_retorno',
            'cachet_agenciado', 'cachet_em', 'cachet_crowd', 'cachet_crowd_em',
            'tipo', 'cachet_nota',
            'hora_extra', 'hora_extra_backup', 'hora_extra_crowd',
            'num_horas_extra', 'num_horas_extra_backup', 'num_horas_extra_crowd',
            'valor_hora_extra', 'valor_hora_extra_em',
            'valor_hora_extra_crowd', 'valor_hora_extra_crowd_em',
            'valor_horas_extra_crowd',
            'data_check', 'data_check_crowd',
            'agenciados_pre_selecao', 'agenciados_escolhidos', 'agenciados_foi',
            'agenciados_sos', 'backups', 'crowds_lista', 'sos_nao_agenciados',
            'totais',
        ]


class DiaFilmagemSerializer(serializers.ModelSerializer):
    """Serializer completo para leitura (inclui crowds, agenciados e horas extra nested)."""
    crowds = CrowdDiaSerializer(many=True, read_only=True)
    agenciados = AgenciadoDiaSerializer(many=True, read_only=True)
    horas_extra_agenciados = AgenciadoHoraExtraSerializer(many=True, read_only=True)
    horas_extra_crowds = CrowdHoraExtraSerializer(many=True, read_only=True)

    class Meta:
        model = DiaFilmagem
        fields = [
            'id', 'numero_dia', 'data_filmagem', 'data_retorno',
            'cachet_agenciado', 'cachet_em', 'cachet_crowd', 'cachet_crowd_em',
            'tipo', 'cachet_nota',
            'hora_extra', 'hora_extra_backup', 'hora_extra_crowd',
            'num_horas_extra', 'num_horas_extra_backup', 'num_horas_extra_crowd',
            'valor_hora_extra', 'valor_hora_extra_em',
            'valor_hora_extra_crowd', 'valor_hora_extra_crowd_em',
            'valor_horas_extra_crowd',
            'data_check', 'data_check_crowd',
            'agenciados_pre_selecao', 'agenciados_escolhidos', 'agenciados_foi',
            'agenciados_sos', 'backups', 'crowds_lista', 'sos_nao_agenciados',
            'totais',
            'crowds', 'agenciados',
            'horas_extra_agenciados', 'horas_extra_crowds',
        ]


class NotaPropostaSerializer(serializers.ModelSerializer):
    criado_por_nome = serializers.CharField(source='criado_por.username', read_only=True)

    class Meta:
        model = NotaProposta
        fields = ['id', 'texto', 'data_criacao', 'criado_por', 'criado_por_nome']
        read_only_fields = ['data_criacao']


class EmailPropostaDataSerializer(serializers.ModelSerializer):
    enviado_por_nome = serializers.CharField(source='enviado_por.username', read_only=True)

    class Meta:
        model = EmailPropostaData
        fields = ['id', 'destinatarios', 'assunto', 'corpo', 'data_envio', 'enviado_por', 'enviado_por_nome']
        read_only_fields = ['data_envio']


class FaturaClienteSerializer(serializers.ModelSerializer):
    criado_por_nome = serializers.CharField(source='criado_por.username', read_only=True)

    class Meta:
        model = FaturaCliente
        fields = [
            'id', 'proposta', 'numero_fatura', 'data_emissao',
            'valor_sem_iva', 'taxa_iva', 'valor_iva', 'valor_total',
            'criado_em', 'criado_por', 'criado_por_nome',
        ]
        read_only_fields = ['valor_iva', 'valor_total', 'criado_em']


class PropostaFigListSerializer(serializers.ModelSerializer):
    """Serializer simplificado para listagens."""
    tenant_nome = serializers.CharField(source='tenant.nome', read_only=True)
    total_dias = serializers.SerializerMethodField()
    data_primeiro_dia = serializers.SerializerMethodField()
    total_geral_faturado = serializers.SerializerMethodField()
    total_geral_selecionado = serializers.SerializerMethodField()

    class Meta:
        model = PropostaFig
        fields = [
            'id', 'nome', 'produtora', 'estado', 'tipo_proposta', 'tenant', 'tenant_nome',
            'total_dias', 'data_criacao', 'data_criacao_original',
            'data_primeiro_dia', 'total_geral_faturado', 'total_geral_selecionado',
            'valor_total_pago_c_iva', 'nome_factura_1',
            'email_enviado', 'participantes_adicionados',
        ]
        read_only_fields = ['data_criacao']

    def get_total_dias(self, obj):
        return obj.dias_filmagem.count()

    def get_data_primeiro_dia(self, obj):
        primeiro = obj.dias_filmagem.filter(data_filmagem__isnull=False).order_by('numero_dia').first()
        return str(primeiro.data_filmagem) if primeiro else None

    def get_total_geral_faturado(self, obj):
        return obj.totais.get('total_geral_faturado', '')

    def get_total_geral_selecionado(self, obj):
        return obj.totais.get('total_geral_selecionado', '')


class PropostaFigDetailSerializer(serializers.ModelSerializer):
    """Serializer completo para detalhes da proposta."""
    tenant_nome = serializers.CharField(source='tenant.nome', read_only=True)
    dias_filmagem = DiaFilmagemSerializer(many=True, read_only=True)
    notas = NotaPropostaSerializer(many=True, read_only=True)
    emails_enviados = EmailPropostaDataSerializer(many=True, read_only=True)

    class Meta:
        model = PropostaFig
        fields = '__all__'
        read_only_fields = ['data_criacao', 'data_atualizacao']


class PropostaFigCreateUpdateSerializer(serializers.ModelSerializer):
    """Serializer para criar/atualizar propostas. O tenant é definido automaticamente pela view."""

    class Meta:
        model = PropostaFig
        exclude = ['data_criacao', 'data_atualizacao', 'dados_raw']
        extra_kwargs = {
            'tenant': {'required': False},
        }
