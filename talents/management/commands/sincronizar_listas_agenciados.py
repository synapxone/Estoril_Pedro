"""
Management command: sincronizar_listas_agenciados

Recomputes propostas_participadas, propostas_por_faturar, propostas_faturadas
for all UserInfo records using both AgenciadoDia records AND legacy
DiaFilmagem.agenciados_foi text fields.

Usage:
    python manage.py sincronizar_listas_agenciados
"""
from django.core.management.base import BaseCommand

from talents.models import UserInfo
from talents.signals import _recompute_propostas


class Command(BaseCommand):
    help = (
        'Sincroniza propostas_participadas, propostas_por_faturar e '
        'propostas_faturadas para todos os agenciados'
    )

    def handle(self, *args, **options):
        ids = list(UserInfo.objects.values_list('id', flat=True))
        total = len(ids)
        corrigidos = 0
        ja_corretos = 0

        self.stdout.write(f'A verificar {total} agenciados...\n')

        for i, uid in enumerate(ids, 1):
            # Snapshot before
            old = UserInfo.objects.filter(pk=uid).values(
                'propostas_participadas',
                'propostas_por_faturar',
                'propostas_faturadas',
            ).first()

            _recompute_propostas(uid)

            # Snapshot after
            new = UserInfo.objects.filter(pk=uid).values(
                'propostas_participadas',
                'propostas_por_faturar',
                'propostas_faturadas',
            ).first()

            changed = (
                old['propostas_participadas'] != new['propostas_participadas']
                or old['propostas_por_faturar'] != new['propostas_por_faturar']
                or old['propostas_faturadas'] != new['propostas_faturadas']
            )

            if changed:
                corrigidos += 1
                nome = UserInfo.objects.filter(pk=uid).values_list(
                    'nome_completo', flat=True
                ).first()
                self.stdout.write(
                    f'  Corrigido: {nome} (id={uid})'
                    f'  participadas: {len(old["propostas_participadas"])} -> {len(new["propostas_participadas"])}'
                    f'  por_faturar: {len(old["propostas_por_faturar"])} -> {len(new["propostas_por_faturar"])}'
                    f'  faturadas: {len(old["propostas_faturadas"])} -> {len(new["propostas_faturadas"])}'
                )
            else:
                ja_corretos += 1

            if i % 100 == 0:
                self.stdout.write(f'  Progresso: {i}/{total}')

        self.stdout.write('')
        self.stdout.write(self.style.SUCCESS(
            f'Agenciados verificados: {total}\n'
            f'Listas corrigidas: {corrigidos}\n'
            f'Ja estavam corretas: {ja_corretos}'
        ))
