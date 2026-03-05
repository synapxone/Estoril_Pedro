"""
Importa os idiomas falados a partir das colunas booleanas "falas <Idioma>"
do CSV do Bubble.io.

Para cada agenciado identificado pelo bubble_unique_id, apaga os idiomas
existentes e recria-os com base nas colunas que têm valor "yes".

Uso:
    python manage.py import_idiomas_falas ficheiros/all-User-Infos-modified--_2026-02-20_18-18-07.csv
"""

import csv
import os

from django.core.management.base import BaseCommand

from talents.models import Idioma, UserInfo

# Mapeamento coluna CSV → nome do idioma a guardar
FALAS_COLS = {
    'falas Alemão': 'Alemão',
    'falas bengali': 'Bengali',
    'falas Checo': 'Checo',
    'falas Chinês': 'Chinês',
    'falas coreano': 'Coreano',
    'falas Criolo': 'Crioulo',
    'falas Croata': 'Croata',
    'falas Espanhol': 'Espanhol',
    'falas Francês': 'Francês',
    'falas Grego': 'Grego',
    'falas Hindi': 'Hindi',
    'falas Holandês': 'Holandês',
    'falas Inglês': 'Inglês',
    'falas Italiano': 'Italiano',
    'falas Japonês': 'Japonês',
    'falas Mandarim': 'Mandarim',
    'falas Norueguês': 'Norueguês',
    'falas Polaco': 'Polaco',
    'falas Português (BR)': 'Português (BR)',
    'falas Português (PT)': 'Português (PT)',
    'falas Punjabi': 'Punjabi',
    'falas Romeno': 'Romeno',
    'falas Russo': 'Russo',
    'falas Servo': 'Servo',
    'falas tailandes': 'Tailandês',
    'falas Turco': 'Turco',
    'falas Ucraniano': 'Ucraniano',
    'falas Árabe': 'Árabe',
}


class Command(BaseCommand):
    help = 'Importa idiomas falados a partir das colunas "falas_*" do CSV'

    def add_arguments(self, parser):
        parser.add_argument('csv_file', type=str, help='Caminho para o ficheiro CSV')
        parser.add_argument(
            '--dry-run',
            action='store_true',
            help='Mostra o que seria feito sem alterar a base de dados',
        )

    def handle(self, *args, **options):
        csv_path = options['csv_file']
        dry_run = options['dry_run']

        if not os.path.exists(csv_path):
            self.stderr.write(self.style.ERROR(f'Ficheiro não encontrado: {csv_path}'))
            return

        with open(csv_path, newline='', encoding='utf-8') as f:
            rows = list(csv.DictReader(f))

        self.stdout.write(f'Registos no CSV: {len(rows)}')
        if dry_run:
            self.stdout.write(self.style.WARNING('-- DRY RUN: nenhuma alteração será feita --'))

        # Construir lookup bubble_unique_id → pk sem carregar campos decimais
        bubble_to_pk = dict(
            UserInfo.objects.exclude(bubble_unique_id='')
            .values_list('bubble_unique_id', 'pk')
        )
        self.stdout.write(f'Agenciados com bubble_unique_id: {len(bubble_to_pk)}')

        processados = atualizados = sem_match = total_idiomas = 0

        for row in rows:
            bubble_id = row.get('unique id', '').strip()
            if not bubble_id:
                continue

            pk = bubble_to_pk.get(bubble_id)
            if pk is None:
                sem_match += 1
                continue

            # Recolher idiomas activos nesta linha
            idiomas = [
                nome
                for col, nome in FALAS_COLS.items()
                if row.get(col, '').strip().lower() in ('yes', 'true', '1', 'sim')
            ]

            if not idiomas:
                processados += 1
                continue

            if not dry_run:
                Idioma.objects.filter(user_info_id=pk).delete()
                Idioma.objects.bulk_create(
                    [Idioma(user_info_id=pk, nome=nome) for nome in idiomas]
                )

            total_idiomas += len(idiomas)
            atualizados += 1
            processados += 1

        self.stdout.write(self.style.SUCCESS(
            f'\nConcluído: {processados} processados, {atualizados} agenciados actualizados, '
            f'{total_idiomas} idiomas criados, {sem_match} sem correspondência.'
        ))
