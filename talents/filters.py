import django_filters
from django.db.models import Q
from .models import UserInfo


class UserInfoFilter(django_filters.FilterSet):
    # Filtros de intervalo — altura
    altura_min = django_filters.NumberFilter(field_name='altura', lookup_expr='gte')
    altura_max = django_filters.NumberFilter(field_name='altura', lookup_expr='lte')

    # Filtros de intervalo — idade
    idade_min = django_filters.NumberFilter(field_name='idade', lookup_expr='gte')
    idade_max = django_filters.NumberFilter(field_name='idade', lookup_expr='lte')

    # Filtro por departamento (relação, contém)
    departamento = django_filters.CharFilter(
        field_name='departamentos__nome',
        lookup_expr='icontains',
    )

    # Filtro por nacionalidade (contém)
    nacionalidade = django_filters.CharFilter(
        field_name='nacionalidade',
        lookup_expr='icontains',
    )

    # Filtro por data de inscrição — só a partir de uma data (exclusive)
    data_inscricao_apos = django_filters.DateFilter(
        field_name='data_inscricao',
        lookup_expr='date__gt',
    )

    # Filtros de habilidades — aceitam valores separados por vírgula (lógica AND entre itens)
    desportos = django_filters.CharFilter(method='filter_lista_desportos')
    idiomas = django_filters.CharFilter(method='filter_lista_idiomas')
    musica = django_filters.CharFilter(method='filter_lista_musica')
    dancas = django_filters.CharFilter(method='filter_lista_dancas')
    lutas = django_filters.CharFilter(method='filter_lista_lutas')
    outras_habilidades = django_filters.CharFilter(method='filter_lista_outras_habilidades')

    def _filter_habilidades(self, queryset, lista_field, related_name, related_field, value):
        """
        Cada item selecionado é uma condição AND (agenciado tem de ter TODOS os itens).
        Dentro de cada item, OR entre campo desnormalizado e relação direta.
        distinct() evita duplicados por JOIN.
        """
        if not value:
            return queryset
        items = [v.strip() for v in value.split(',') if v.strip()]
        if not items:
            return queryset
        for item in items:
            q = Q(**{f'{lista_field}__contains': item}) | Q(**{f'{related_name}__{related_field}__contains': item})
            queryset = queryset.filter(q)
        return queryset.distinct()

    def filter_lista_desportos(self, queryset, name, value):
        return self._filter_habilidades(queryset, 'lista_desportos', 'habilidades_desporto', 'tipo', value)

    def filter_lista_idiomas(self, queryset, name, value):
        return self._filter_habilidades(queryset, 'lista_idiomas', 'idiomas_falas', 'nome', value)

    def filter_lista_musica(self, queryset, name, value):
        return self._filter_habilidades(queryset, 'lista_musica', 'habilidades_musica', 'instrumento', value)

    def filter_lista_dancas(self, queryset, name, value):
        return self._filter_habilidades(queryset, 'lista_dancas', 'habilidades_danca', 'tipo', value)

    def filter_lista_lutas(self, queryset, name, value):
        return self._filter_habilidades(queryset, 'lista_lutas', 'habilidades_luta', 'tipo', value)

    def filter_lista_outras_habilidades(self, queryset, name, value):
        return self._filter_habilidades(queryset, 'lista_outras_habilidades', 'habilidades_outros', 'tipo', value)

    class Meta:
        model = UserInfo
        fields = [
            'genero',
            'estado',
            'etnia',
            'camisa',
            'casaco',
            'calca',
            'cor_olhos',
            'cor_cabelo',
            'tipo_cabelo',
            'tem_tattoo',
            'tem_piercing',
        ]
