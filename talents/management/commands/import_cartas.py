import csv

from django.core.management.base import BaseCommand
from django.db import transaction

from talents.models import UserInfo


CSV_PATH = 'ficheiros/all-User-Infos-modified--_2026-02-20_18-18-07.csv'

# CSV column → model field
MAPEAMENTO = {
    'carta carro?v2':       'carta_carro',
    'carta mota?v2':        'carta_mota',
    'carta 125?v2':         'carta_mota_125cc',
    'carta pesados?v2':     'carta_pesados',
    'carta patrão local?v2': 'carta_patrao_local',
}


class Command(BaseCommand):
    help = 'Migra campos de carta de condução do CSV para os campos booleanos do modelo'

    def handle(self, *args, **options):
        atualizados = 0
        nao_encontrados = 0

        with open(CSV_PATH, encoding='utf-8') as f:
            reader = csv.DictReader(f)

            # Mapear bubble_unique_id → pk de todos os agenciados existentes
            id_para_pk = dict(
                UserInfo.objects.values_list('bubble_unique_id', 'pk')
            )

            updates: dict[int, dict] = {}  # pk → {campo: valor}

            for row in reader:
                bubble_id = row.get('unique id', '').strip()
                if not bubble_id or bubble_id not in id_para_pk:
                    nao_encontrados += 1
                    continue

                pk = id_para_pk[bubble_id]
                campos = {}
                for col_csv, campo_model in MAPEAMENTO.items():
                    if row.get(col_csv, '').strip().lower() == 'yes':
                        campos[campo_model] = True
                if campos:
                    updates[pk] = campos

        # Aplicar actualizações em lotes por campo para eficiência
        with transaction.atomic():
            for pk, campos in updates.items():
                UserInfo.objects.filter(pk=pk).update(**campos)
                atualizados += 1

        self.stdout.write(self.style.SUCCESS(
            f'Concluído: {atualizados} agenciados atualizados, '
            f'{nao_encontrados} IDs não encontrados na base de dados.'
        ))
