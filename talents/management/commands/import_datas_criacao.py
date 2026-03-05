"""
Atualiza o campo data_criacao de cada UserInfo com o valor da coluna
'data criacão' do ficheiro User_Infos_Full.xlsx, identificando cada
agenciado pelo campo 'unique id' (bubble_unique_id).

Uso:
    python manage.py import_datas_criacao
"""

from datetime import datetime, timezone
import openpyxl
from django.core.management.base import BaseCommand
from django.db import transaction
from talents.models import UserInfo

XLSX_PATH = 'ficheiros/User_Infos_Full.xlsx'
DATE_FMT  = '%b %d, %Y %I:%M %p'   # Ex: "Dec 26, 2023 4:31 pm"


def parse_date(val):
    if not val:
        return None
    if isinstance(val, datetime):
        return val.replace(tzinfo=timezone.utc) if val.tzinfo is None else val
    try:
        return datetime.strptime(str(val).strip(), DATE_FMT).replace(tzinfo=timezone.utc)
    except ValueError:
        return None


class Command(BaseCommand):
    help = 'Importa data_criacao do xlsx para cada UserInfo'

    def handle(self, *args, **options):
        self.stdout.write('A ler ficheiro...')
        wb = openpyxl.load_workbook(XLSX_PATH, read_only=True, data_only=True)
        ws = wb.active

        headers = [cell.value for cell in next(ws.iter_rows(min_row=1, max_row=1))]
        idx_uid  = headers.index('unique id')
        idx_data = headers.index('data criacão')

        # Mapa bubble_unique_id → pk
        id_para_pk = dict(
            UserInfo.objects.exclude(bubble_unique_id='')
            .values_list('bubble_unique_id', 'pk')
        )
        self.stdout.write(f'Agenciados na BD: {len(id_para_pk)}')

        atualizados = 0
        sem_match   = 0
        sem_data    = 0

        with transaction.atomic():
            for row in ws.iter_rows(min_row=2, values_only=True):
                uid  = str(row[idx_uid]).strip() if row[idx_uid] else ''
                data = parse_date(row[idx_data])

                if not uid or uid not in id_para_pk:
                    sem_match += 1
                    continue
                if not data:
                    sem_data += 1
                    continue

                pk = id_para_pk[uid]
                # update() ignora auto_now_add
                UserInfo.objects.filter(pk=pk).update(data_criacao=data)
                atualizados += 1

        self.stdout.write(self.style.SUCCESS(
            f'Concluído: {atualizados} atualizados | '
            f'{sem_match} sem match | {sem_data} sem data'
        ))
