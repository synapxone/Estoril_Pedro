"""
Management command: backfill_propostas

Recomputes propostas_participadas, propostas_por_faturar, propostas_faturadas
for all UserInfo records based on live AgenciadoDia and PagamentoEfetuado data.

Usage:
    python manage.py backfill_propostas
"""
from django.core.management.base import BaseCommand

from talents.models import UserInfo
from talents.signals import _recompute_propostas


class Command(BaseCommand):
    help = 'Recompute proposal lists for all UserInfo from live DB data'

    def handle(self, *args, **options):
        ids = list(UserInfo.objects.values_list('id', flat=True))
        total = len(ids)
        self.stdout.write(f'Backfilling {total} agenciados...')

        for i, uid in enumerate(ids, 1):
            _recompute_propostas(uid)
            if i % 100 == 0 or i == total:
                self.stdout.write(f'  {i}/{total}')

        self.stdout.write(self.style.SUCCESS(f'Done. {total} agenciados updated.'))
