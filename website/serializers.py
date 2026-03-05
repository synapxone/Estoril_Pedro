from rest_framework import serializers
from .models import Projeto, ImagemProjeto, MensagemContacto


def _get_image_url(img_obj, request=None):
    """Build a working absolute URL for an ImagemProjeto."""
    if img_obj.imagem_url:
        return img_obj.imagem_url
    if not img_obj.imagem or not img_obj.imagem.name:
        return None
    from django.conf import settings
    # Cloudinary configured: files live on Cloudinary, use storage URL
    if getattr(settings, 'CLOUDINARY_CLOUD_NAME', ''):
        try:
            return img_obj.imagem.url
        except Exception:
            pass
    # Local filesystem: use /media/ path
    media_path = f'/media/{img_obj.imagem.name}'
    if request:
        return request.build_absolute_uri(media_path)
    return media_path


class ImagemProjetoSerializer(serializers.ModelSerializer):
    url = serializers.SerializerMethodField()

    class Meta:
        model = ImagemProjeto
        fields = ['id', 'imagem', 'imagem_url', 'url', 'legenda', 'imagem_principal', 'ordem', 'criada_em']
        read_only_fields = ['criada_em']

    def get_url(self, obj):
        request = self.context.get('request')
        return _get_image_url(obj, request)


class ProjetoListSerializer(serializers.ModelSerializer):
    thumbnail_url = serializers.SerializerMethodField()
    num_imagens = serializers.SerializerMethodField()

    class Meta:
        model = Projeto
        fields = [
            'id', 'nome', 'tipo', 'universo', 'em_destaque', 'na_galeria',
            'ativo', 'ordem_destaque', 'thumbnail_url', 'num_imagens', 'criado_em',
        ]
        read_only_fields = ['criado_em']

    def get_thumbnail_url(self, obj):
        principal = obj.imagens.filter(imagem_principal=True).first()
        if not principal:
            principal = obj.imagens.first()
        if principal:
            request = self.context.get('request')
            return _get_image_url(principal, request)
        return None

    def get_num_imagens(self, obj):
        return obj.imagens.count()


class ProjetoDetailSerializer(serializers.ModelSerializer):
    imagens = ImagemProjetoSerializer(many=True, read_only=True)

    class Meta:
        model = Projeto
        fields = [
            'id', 'nome', 'descricao', 'tipo', 'universo', 'em_destaque',
            'na_galeria', 'ativo', 'ordem_destaque', 'imagens',
            'criado_em', 'atualizado_em',
        ]
        read_only_fields = ['criado_em', 'atualizado_em']


class ProjetoCreateUpdateSerializer(serializers.ModelSerializer):
    class Meta:
        model = Projeto
        fields = [
            'id', 'nome', 'descricao', 'tipo', 'universo', 'em_destaque',
            'na_galeria', 'ativo', 'ordem_destaque',
        ]

    def validate(self, data):
        # Validate max 8 destaque per tenant on create/update
        if data.get('em_destaque'):
            request = self.context.get('request')
            if request and hasattr(request.user, 'profile'):
                tenant = request.user.profile.tenant
                qs = Projeto.objects.filter(tenant=tenant, em_destaque=True)
                if self.instance:
                    qs = qs.exclude(pk=self.instance.pk)
                if qs.count() >= 8:
                    raise serializers.ValidationError(
                        {'em_destaque': 'Máximo de 8 projetos em destaque atingido.'}
                    )
        return data


class MensagemContactoSerializer(serializers.ModelSerializer):
    lida_por_nome = serializers.SerializerMethodField()

    class Meta:
        model = MensagemContacto
        fields = [
            'id', 'nome', 'email', 'telefone', 'assunto', 'mensagem',
            'estado', 'recebida_em', 'lida_em', 'lida_por', 'lida_por_nome', 'ip_origem',
        ]
        read_only_fields = ['recebida_em', 'lida_em', 'lida_por', 'ip_origem']

    def get_lida_por_nome(self, obj):
        if obj.lida_por:
            return obj.lida_por.get_full_name() or obj.lida_por.username
        return None


class ContactoPublicoSerializer(serializers.ModelSerializer):
    class Meta:
        model = MensagemContacto
        fields = ['nome', 'email', 'telefone', 'assunto', 'mensagem']

    def validate_email(self, value):
        if not value or '@' not in value:
            raise serializers.ValidationError('Email inválido.')
        return value
