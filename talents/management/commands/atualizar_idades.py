"""
Recalcula o campo `idade` de todos os agenciados com data de nascimento.

Uso manual:
    python manage.py atualizar_idades

Para correr diariamente (macOS/Linux), adiciona ao crontab:
    0 3 * * * cd /Users/pedromeaud/Desktop/talent-agency-app && source venv/bin/activate && python manage.py atualizar_idades >> logs/atualizar_idades.log 2>&1
"""

from datetime import date

from django.core.management.base import BaseCommand
from django.db import transaction

from talents.models import UserInfo


def calcular_idade(data_nascimento):
    hoje = date.today()
    return hoje.year - data_nascimento.year - (
        (hoje.month, hoje.day) < (data_nascimento.month, data_nascimento.day)
    )


class Command(BaseCommand):
    help = 'Recalcula a idade de todos os agenciados com data de nascimento'

    def handle(self, *args, **options):
        qs = UserInfo.objects.exclude(data_nascimento=None).only('id', 'data_nascimento', 'idade')
        atualizados = 0

        with transaction.atomic():
            for agenciado in qs.iterator(chunk_size=500):
                nova_idade = calcular_idade(agenciado.data_nascimento)
                if agenciado.idade != nova_idade:
                    agenciado.idade = nova_idade
                    agenciado.save(update_fields=['idade'])
                    atualizados += 1

        self.stdout.write(self.style.SUCCESS(
            f'{date.today()} — {atualizados} idades atualizadas (total com nascimento: {qs.count()})'
        ))
