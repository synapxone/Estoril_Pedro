"""
Management command: importar_emails_bubble

Imports historical email records from Bubble.io CSV export into EmailLog.
Idempotent — uses bubble_unique_id to prevent duplicates.

Usage:
    python manage.py importar_emails_bubble
"""
import csv
from datetime import datetime
from decimal import Decimal, InvalidOperation
from pathlib import Path

from django.core.management.base import BaseCommand
from django.contrib.auth.models import User
from django.utils import timezone

from talents.models import UserInfo, EmailLog
from proposals.models import PropostaFig


CSV_PATH = Path(__file__).resolve().parents[3] / (
    'ficheiros/export_All-Email-Proposta-Data-modified--'
    '_2026-03-02_18-08-54.csv'
)


def parse_date(value):
    """Parse 'Oct 7, 2025 12:00 am' → date or None."""
    if not value or not value.strip():
        return None
    try:
        return datetime.strptime(value.strip(), '%b %d, %Y %I:%M %p').date()
    except ValueError:
        return None


def parse_datetime(value):
    """Parse 'Jan 16, 2026 4:32 pm' → timezone-aware datetime or None."""
    if not value or not value.strip():
        return None
    try:
        dt = datetime.strptime(value.strip(), '%b %d, %Y %I:%M %p')
        return timezone.make_aware(dt) if timezone.is_naive(dt) else dt
    except ValueError:
        return None


def parse_decimal(value):
    """Parse string to Decimal or None."""
    if not value or not value.strip():
        return None
    try:
        return Decimal(value.strip())
    except (InvalidOperation, ValueError):
        return None


class Command(BaseCommand):
    help = 'Import historical email records from Bubble.io CSV into EmailLog'

    def handle(self, *args, **options):
        if not CSV_PATH.exists():
            self.stderr.write(self.style.ERROR(f'CSV not found: {CSV_PATH}'))
            return

        # Pre-build lookup caches
        self.stdout.write('Building lookup caches...')

        # email (lowercase) → UserInfo id
        email_to_user = {}
        for uid, email in UserInfo.objects.values_list('id', 'email'):
            if email:
                email_to_user[email.strip().lower()] = uid

        # bubble unique_id → PropostaFig id
        bubble_to_proposta = {}
        for uid_b, pid in PropostaFig.objects.exclude(
            unique_id_bubble=''
        ).values_list('unique_id_bubble', 'id'):
            bubble_to_proposta[uid_b] = pid

        # creator email (lowercase) → User id
        email_to_auth_user = {}
        for u_id, u_email in User.objects.values_list('id', 'email'):
            if u_email:
                email_to_auth_user[u_email.strip().lower()] = u_id

        # Existing bubble_unique_ids for dedup
        existing_ids = set(
            EmailLog.objects.filter(
                bubble_unique_id__isnull=False
            ).values_list('bubble_unique_id', flat=True)
        )

        importados = 0
        skipped = 0
        erros = 0
        agenciados_nao_encontrados = set()
        propostas_nao_encontradas = set()

        with open(CSV_PATH, newline='', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            rows = list(reader)

        self.stdout.write(f'CSV loaded: {len(rows)} rows\n')

        for i, row in enumerate(rows, 1):
            bubble_uid = (row.get('unique id') or '').strip()
            if not bubble_uid:
                erros += 1
                continue

            if bubble_uid in existing_ids:
                skipped += 1
                continue

            # Parse fields
            data_part = parse_date(row.get('data_participacao'))
            enviado_em = parse_datetime(row.get('enviado_em'))
            valor = parse_decimal(row.get('valor_total'))
            email_dest = (row.get('user_info') or '').strip()
            proposta_bubble = (row.get('proposta') or '').strip()
            creator_email = (row.get('Creator') or '').strip()

            if not enviado_em:
                # Fallback to Creation Date
                enviado_em = parse_datetime(row.get('Creation Date'))
            if not enviado_em:
                enviado_em = timezone.now()

            # Lookups
            agenciado_id = email_to_user.get(email_dest.lower()) if email_dest else None
            if email_dest and not agenciado_id:
                agenciados_nao_encontrados.add(email_dest)

            proposta_id = None
            if proposta_bubble:
                proposta_id = bubble_to_proposta.get(proposta_bubble)
                if not proposta_id:
                    propostas_nao_encontradas.add(proposta_bubble)

            enviado_por_id = None
            enviado_por_nome = creator_email or None
            if creator_email:
                enviado_por_id = email_to_auth_user.get(creator_email.lower())

            try:
                EmailLog.objects.create(
                    tipo='financeiro',
                    agenciado_id=agenciado_id,
                    email_destino=email_dest or '',
                    assunto='AUTORIZAÇÃO DE PAGAMENTO',
                    proposta_id=proposta_id,
                    valor_total=valor,
                    data_participacao=data_part,
                    enviado_em=enviado_em,
                    enviado_por_id=enviado_por_id,
                    enviado_por_nome=enviado_por_nome,
                    estado='enviado',
                    importado_bubble=True,
                    bubble_unique_id=bubble_uid,
                )
                importados += 1
            except Exception as e:
                erros += 1
                if erros <= 5:
                    self.stderr.write(f'  Erro linha {i}: {e}')

            if i % 100 == 0:
                self.stdout.write(f'  Progresso: {i}/{len(rows)}')

        self.stdout.write('')
        self.stdout.write(self.style.SUCCESS(
            f'Importados: {importados} | '
            f'Skipped (ja existiam): {skipped} | '
            f'Erros: {erros} | '
            f'Agenciados nao encontrados: {len(agenciados_nao_encontrados)} | '
            f'Propostas nao encontradas: {len(propostas_nao_encontradas)}'
        ))

        if agenciados_nao_encontrados and len(agenciados_nao_encontrados) <= 10:
            self.stdout.write(f'  Emails nao encontrados: {", ".join(sorted(agenciados_nao_encontrados))}')
        if propostas_nao_encontradas and len(propostas_nao_encontradas) <= 10:
            self.stdout.write(f'  Bubble IDs propostas nao encontrados: {", ".join(sorted(propostas_nao_encontradas))}')
