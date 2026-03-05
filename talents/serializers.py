from rest_framework import serializers
from .models import (
    UserInfo, Departamento, Etiqueta, Nota, TrabalhoRealizado,
    Idioma, HabilidadeDanca, HabilidadeDesporto, HabilidadeLuta,
    HabilidadeMusica, HabilidadeOutros, PagamentoEfetuado, EmailLog
)


class DepartamentoSerializer(serializers.ModelSerializer):
    class Meta:
        model = Departamento
        fields = ['id', 'nome']


class EtiquetaSerializer(serializers.ModelSerializer):
    class Meta:
        model = Etiqueta
        fields = ['id', 'nome']


class NotaSerializer(serializers.ModelSerializer):
    class Meta:
        model = Nota
        fields = ['id', 'texto', 'data_criacao']
        read_only_fields = ['data_criacao']


class TrabalhoRealizadoSerializer(serializers.ModelSerializer):
    class Meta:
        model = TrabalhoRealizado
        fields = ['id', 'descricao', 'data_criacao']
        read_only_fields = ['data_criacao']


class IdiomaSerializer(serializers.ModelSerializer):
    class Meta:
        model = Idioma
        fields = ['id', 'nome']


class HabilidadeDancaSerializer(serializers.ModelSerializer):
    class Meta:
        model = HabilidadeDanca
        fields = ['id', 'tipo']


class HabilidadeDesportoSerializer(serializers.ModelSerializer):
    class Meta:
        model = HabilidadeDesporto
        fields = ['id', 'tipo']


class HabilidadeLutaSerializer(serializers.ModelSerializer):
    class Meta:
        model = HabilidadeLuta
        fields = ['id', 'tipo']


class HabilidadeMusicaSerializer(serializers.ModelSerializer):
    class Meta:
        model = HabilidadeMusica
        fields = ['id', 'instrumento']


class HabilidadeOutrosSerializer(serializers.ModelSerializer):
    class Meta:
        model = HabilidadeOutros
        fields = ['id', 'tipo']


class PagamentoEfetuadoSerializer(serializers.ModelSerializer):
    agenciado_id = serializers.SerializerMethodField()
    agenciado_nome = serializers.SerializerMethodField()
    propostas = serializers.SerializerMethodField()

    def get_agenciado_id(self, obj):
        return obj.user_info_id

    def get_agenciado_nome(self, obj):
        if obj.user_info:
            return obj.user_info.nome_artistico or obj.user_info.nome_completo
        return obj.nome_rv or ''

    def get_propostas(self, obj):
        if not obj.propostas_a_pagar:
            return []
        lookup = self.context.get('propostas_lookup', {})
        resultado = []
        for bid in obj.propostas_a_pagar.split(','):
            bid = bid.strip()
            if not bid:
                continue
            proposta = lookup.get(bid)
            if proposta:
                resultado.append({'id': proposta['id'], 'nome': proposta['nome']})
            else:
                resultado.append({'id': None, 'nome': bid})
        return resultado

    class Meta:
        model = PagamentoEfetuado
        fields = [
            'id', 'user_info', 'valor', 'data_pagamento', 'descricao',
            'nome_rv', 'numero_rv', 'data_rv', 'email_usuario', 'propostas_a_pagar',
            'bubble_unique_id', 'agenciado_id', 'agenciado_nome', 'propostas',
        ]


_LIST_IMAGE_FIELDS = ['foto_perfil', 'composite']


class UserInfoListSerializer(serializers.ModelSerializer):
    """Serializer simplificado para listagens (menos campos)"""
    etiquetas = EtiquetaSerializer(many=True, read_only=True)
    trabalhos_realizados = TrabalhoRealizadoSerializer(many=True, read_only=True)

    class Meta:
        model = UserInfo
        fields = [
            'id', 'numeracao', 'nome_completo', 'nome_artistico',
            'idade', 'genero', 'email', 'telemovel',
            'foto_perfil', 'composite', 'localidade',
            'estado', 'status', 'data_criacao', 'data_inscricao',
            'etiquetas', 'trabalhos_realizados',
        ]
        read_only_fields = ['id', 'data_criacao']

    def to_representation(self, instance):
        data = super().to_representation(instance)
        for fname in _LIST_IMAGE_FIELDS:
            field = getattr(instance, fname, None)
            if not field or not field.name:
                continue
            name = field.name
            if name.startswith('http://') or name.startswith('https://'):
                data[fname] = name
            elif name.startswith('//'):
                data[fname] = 'https:' + name
        return data


_IMAGE_FIELDS = [
    'foto_perfil', 'composite', 'assinatura',
    'foto_rosto_sorriso', 'foto_corpo_inteiro', 'foto_rosto_serio',
    'foto_dia_a_dia_1', 'foto_dia_a_dia_2', 'foto_dia_a_dia_3',
    'foto_dia_a_dia_4', 'foto_dia_a_dia_5',
]


class UserInfoDetailSerializer(serializers.ModelSerializer):
    """Serializer completo para detalhes do agenciado"""
    tenant_nome = serializers.CharField(source='tenant.nome', read_only=True)
    departamentos = DepartamentoSerializer(many=True, read_only=True)
    etiquetas = EtiquetaSerializer(many=True, read_only=True)
    notas = NotaSerializer(many=True, read_only=True)
    trabalhos_realizados = TrabalhoRealizadoSerializer(many=True, read_only=True)
    idiomas_falas = IdiomaSerializer(many=True, read_only=True)
    habilidades_danca = HabilidadeDancaSerializer(many=True, read_only=True)
    habilidades_desporto = HabilidadeDesportoSerializer(many=True, read_only=True)
    habilidades_luta = HabilidadeLutaSerializer(many=True, read_only=True)
    habilidades_musica = HabilidadeMusicaSerializer(many=True, read_only=True)
    habilidades_outros = HabilidadeOutrosSerializer(many=True, read_only=True)
    pagamentos_efetuados = PagamentoEfetuadoSerializer(many=True, read_only=True)

    class Meta:
        model = UserInfo
        fields = '__all__'
        read_only_fields = ['id', 'data_criacao', 'data_atualizacao', 'data_inscricao']

    def to_representation(self, instance):
        data = super().to_representation(instance)
        for fname in _IMAGE_FIELDS:
            field = getattr(instance, fname, None)
            if not field or not field.name:
                continue
            name = field.name
            if name.startswith('http://') or name.startswith('https://'):
                data[fname] = name
            elif name.startswith('//'):
                data[fname] = 'https:' + name
            # else: DRF já calculou a URL absoluta correctamente
        return data


class UserInfoCreateUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = UserInfo
        fields = '__all__'
        read_only_fields = [
            'numeracao', 'tenant',
            'status', 'data_inscricao', 'data_criacao', 'data_atualizacao',
        ]

    def to_representation(self, instance):
        data = super().to_representation(instance)
        for fname in _IMAGE_FIELDS:
            field = getattr(instance, fname, None)
            if not field or not field.name:
                continue
            name = field.name
            if name.startswith('http://') or name.startswith('https://'):
                data[fname] = name
            elif name.startswith('//'):
                data[fname] = 'https:' + name
        return data

    def create(self, validated_data):
    # Gerar numeração
        if 'tenant' in validated_data:
            from django.db.models import Max
            from talents.models import UserInfo
            ultimo = UserInfo.objects.filter(tenant=validated_data['tenant']).aggregate(Max('numeracao'))['numeracao__max']
            validated_data['numeracao'] = (ultimo + 1) if ultimo else 1

        return super().create(validated_data)


class EmailLogSerializer(serializers.ModelSerializer):
    agenciado_nome = serializers.SerializerMethodField()
    proposta_nome = serializers.SerializerMethodField()

    def get_agenciado_nome(self, obj):
        if obj.agenciado:
            return obj.agenciado.nome_artistico or obj.agenciado.nome_completo
        return None

    def get_proposta_nome(self, obj):
        if obj.proposta:
            return obj.proposta.nome
        return None

    class Meta:
        model = EmailLog
        fields = [
            'id', 'tipo', 'agenciado', 'agenciado_nome',
            'email_destino', 'assunto', 'proposta', 'proposta_nome',
            'valor_total', 'data_participacao', 'enviado_em',
            'enviado_por_nome', 'estado',
        ]