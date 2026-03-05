"""
Management command: importar_propostas_csv

Imports propostas_participadas, propostas_por_faturar, propostas_faturadas
from the Bubble.io export CSV into the UserInfo model.

Usage:
    python manage.py importar_propostas_csv
    python manage.py importar_propostas_csv --csv ficheiros/other.csv
"""
import csv
import os
from django.core.management.base import BaseCommand
from django.db import transaction

from talents.models import UserInfo
from proposals.models import PropostaFig, DiaFilmagem


CSV_PATH_DEFAULT = os.path.join(
    os.path.dirname(__file__), '..', '..', '..',
    'ficheiros', 'all-User-Infos-modified--_2026-02-20_18-18-07.csv',
)

# CSV column names → UserInfo field name
COLUMN_MAP = {
    'propostas faturadas':    'propostas_faturadas',
    'propostas participadas': 'propostas_participadas',
    'propostas por faturar':  'propostas_por_faturar',
}


def _build_proposta_entry(proposta, user_info):
    """Build the JSON entry for a proposta, including filming dates where
    the agenciado actually attended (foi_filmagem=True)."""
    datas = list(
        DiaFilmagem.objects
        .filter(
            proposta=proposta,
            agenciados__user_info=user_info,
            agenciados__foi_filmagem=True,
        )
        .exclude(data_filmagem__isnull=True)
        .values_list('data_filmagem', flat=True)
        .order_by('data_filmagem')
    )
    return {
        'id': proposta.id,
        'nome': proposta.nome,
        'datas': [d.isoformat() for d in datas],
    }


class Command(BaseCommand):
    help = 'Import propostas_participadas / por_faturar / faturadas from CSV'

    def add_arguments(self, parser):
        parser.add_argument(
            '--csv',
            dest='csv_path',
            default=None,
            help='Path to CSV file (default: ficheiros/all-User-Infos-modified--.csv)',
        )

    def handle(self, *args, **options):
        csv_path = options['csv_path'] or os.path.normpath(CSV_PATH_DEFAULT)
        if not os.path.exists(csv_path):
            self.stderr.write(f'CSV not found: {csv_path}')
            return

        self.stdout.write(f'Reading CSV: {csv_path}')

        # Pre-load all PropostaFig indexed by bubble unique_id
        self.stdout.write('Loading PropostaFig lookup...')
        proposta_lookup = {}
        for p in PropostaFig.objects.only('id', 'nome', 'unique_id_bubble'):
            if p.unique_id_bubble:
                proposta_lookup[p.unique_id_bubble] = p

        # Pre-load UserInfo indexed by bubble_unique_id
        self.stdout.write('Loading UserInfo lookup...')
        userinfo_lookup = {}
        for ui in UserInfo.objects.only('id', 'bubble_unique_id'):
            if ui.bubble_unique_id:
                userinfo_lookup[ui.bubble_unique_id] = ui

        updated = 0
        skipped_no_user = 0
        skipped_no_data = 0

        with open(csv_path, encoding='utf-8-sig', newline='') as f:
            reader = csv.DictReader(f)
            rows = list(reader)

        self.stdout.write(f'Processing {len(rows)} rows...')

        with transaction.atomic():
            for row in rows:
                bubble_uid = (row.get('unique id') or '').strip()
                if not bubble_uid:
                    skipped_no_user += 1
                    continue

                user_info = userinfo_lookup.get(bubble_uid)
                if not user_info:
                    skipped_no_user += 1
                    continue

                # Check if any column has data
                has_data = any(
                    (row.get(col) or '').strip()
                    for col in COLUMN_MAP
                )
                if not has_data:
                    skipped_no_data += 1
                    continue

                update_fields = {}
                for csv_col, model_field in COLUMN_MAP.items():
                    raw = (row.get(csv_col) or '').strip()
                    if not raw:
                        update_fields[model_field] = []
                        continue

                    bubble_ids = [bid.strip() for bid in raw.split(',') if bid.strip()]
                    entries = []
                    for bid in bubble_ids:
                        proposta = proposta_lookup.get(bid)
                        if proposta:
                            entries.append(_build_proposta_entry(proposta, user_info))
                        else:
                            # Proposta not found — store placeholder
                            entries.append({'id': None, 'nome': bid, 'datas': []})
                    update_fields[model_field] = entries

                # Refresh from db to get pk, then update
                UserInfo.objects.filter(pk=user_info.id).update(**update_fields)
                updated += 1

        self.stdout.write(self.style.SUCCESS(
            f'\nDone. Updated: {updated} | '
            f'Skipped (no user): {skipped_no_user} | '
            f'Skipped (no data): {skipped_no_data}'
        ))
