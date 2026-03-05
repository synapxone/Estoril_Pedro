from rest_framework import serializers
from .models import ModeloMensagem, WebhookConfig, MensagemWhatsApp, TemplateWhatsApp


class TemplateWhatsAppSerializer(serializers.ModelSerializer):
    class Meta:
        model = TemplateWhatsApp
        fields = ['id', 'nome', 'descricao', 'ativo', 'criado_em']
        read_only_fields = ['criado_em']


class ModeloMensagemSerializer(serializers.ModelSerializer):
    class Meta:
        model = ModeloMensagem
        fields = ['id', 'nome', 'conteudo', 'is_oficial', 'meta_template_name', 'criado_em', 'atualizado_em']
        read_only_fields = ['id', 'criado_em', 'atualizado_em']


class WebhookConfigSerializer(serializers.ModelSerializer):
    class Meta:
        model = WebhookConfig
        fields = ['id', 'url', 'ativo', 'criado_em', 'atualizado_em']
        read_only_fields = ['id', 'criado_em', 'atualizado_em']


class MensagemWhatsAppSerializer(serializers.ModelSerializer):
    agenciado_nome = serializers.SerializerMethodField()

    class Meta:
        model = MensagemWhatsApp
        fields = [
            'id', 'agenciado', 'agenciado_nome', 'numero_destino', 'estado',
            'erro_detalhe', 'enviada_em', 'modo_envio', 'texto_enviado',
            'grupo_destinatarios', 'dados_enviados',
        ]

    def get_agenciado_nome(self, obj):
        return obj.agenciado.nome_artistico or obj.agenciado.nome_completo
