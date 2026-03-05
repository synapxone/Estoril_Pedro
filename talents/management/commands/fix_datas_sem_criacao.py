"""
Para os 59 agenciados cujo campo 'data criacão' estava vazio no xlsx,
compara pelo nome artístico (e uid como fallback) e atualiza data_criacao
com o valor da coluna 'data inscrição' do ficheiro.

Uso:
    python manage.py fix_datas_sem_criacao
"""

from datetime import datetime, timezone
import openpyxl
from django.core.management.base import BaseCommand
from django.db import transaction
from talents.models import UserInfo

XLSX_PATH = 'ficheiros/User_Infos_Full.xlsx'
DATE_FMT  = '%b %d, %Y %I:%M %p'   # Ex: "Feb 6, 2026 5:25 pm"


def parse_date(val):
    if not val:
        return None
    if isinstance(val, datetime):
        return val.replace(tzinfo=timezone.utc) if val.tzinfo is None else val
    try:
        return datetime.strptime(str(val).strip(), DATE_FMT).replace(tzinfo=timezone.utc)
    except ValueError:
        return None


def normalizar_nome(nome):
    return ' '.join(str(nome or '').strip().lower().split())


class Command(BaseCommand):
    help = 'Atualiza data_criacao dos 59 registos sem data usando data inscrição + comparação por nome artístico'

    def handle(self, *args, **options):
        self.stdout.write('A ler ficheiro xlsx...')
        wb = openpyxl.load_workbook(XLSX_PATH, read_only=True, data_only=True)
        ws = wb.active
        headers = [cell.value for cell in next(ws.iter_rows(min_row=1, max_row=1))]

        idx_uid      = headers.index('unique id')
        idx_nome_art = headers.index('nome artistico')
        idx_data_cri = headers.index('data criacão')
        idx_data_ins = headers.index('data inscrição')

        # Identificar registos no xlsx sem data_criacao mas com data_inscricao
        candidatos = []   # lista de (uid, nome_artistico, data_inscricao)
        for row in ws.iter_rows(min_row=2, values_only=True):
            if row[idx_data_cri]:   # tem data_criacao → já foi tratado
                continue
            data_ins = parse_date(row[idx_data_ins])
            if not data_ins:
                continue
            uid       = str(row[idx_uid]).strip() if row[idx_uid] else ''
            nome_art  = str(row[idx_nome_art]).strip() if row[idx_nome_art] else ''
            if uid or nome_art:
                candidatos.append((uid, nome_art, data_ins))

        self.stdout.write(f'Candidatos no xlsx sem data_criacao: {len(candidatos)}')

        # Agenciados com data_criacao = hoje (os que não foram atualizados)
        from django.utils import timezone as dtz
        hoje = dtz.now().date()
        db_hoje = list(
            UserInfo.objects
            .filter(data_criacao__date=hoje)
            .values('id', 'bubble_unique_id', 'nome_artistico', 'nome_completo')
        )
        self.stdout.write(f'Registos na BD com data de hoje: {len(db_hoje)}')

        # Índices para matching rápido
        uid_para_db  = {r['bubble_unique_id']: r for r in db_hoje if r['bubble_unique_id']}
        nome_para_db = {normalizar_nome(r['nome_artistico'] or r['nome_completo']): r for r in db_hoje}

        atualizados  = 0
        sem_match    = 0

        with transaction.atomic():
            for uid, nome_art, data_ins in candidatos:
                db_rec = None

                # 1. Tentar pelo uid
                if uid and uid in uid_para_db:
                    db_rec = uid_para_db[uid]

                # 2. Fallback: nome artístico
                if not db_rec:
                    chave = normalizar_nome(nome_art)
                    if chave and chave in nome_para_db:
                        db_rec = nome_para_db[chave]

                if not db_rec:
                    sem_match += 1
                    self.stdout.write(f'  Sem match: {nome_art!r}')
                    continue

                UserInfo.objects.filter(pk=db_rec['id']).update(data_criacao=data_ins)
                atualizados += 1
                self.stdout.write(
                    f'  Atualizado: {nome_art!r} → {data_ins.strftime("%Y-%m-%d")}'
                )

        self.stdout.write(self.style.SUCCESS(
            f'\nConcluído: {atualizados} atualizados | {sem_match} sem match'
        ))
