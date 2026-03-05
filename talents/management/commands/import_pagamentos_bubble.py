import json
import os
from datetime import datetime
from decimal import Decimal, InvalidOperation

from django.core.management.base import BaseCommand

from talents.models import PagamentoEfetuado, UserInfo

JSON_PATH = os.path.join(
    os.path.dirname(__file__),
    '../../../ficheiros/export_All-Pagamento-Efetuados-modified_2026-02-24_16-23-23.json',
)


def parse_data(raw: str):
    """Converte '28/10/2025' para date ou None."""
    raw = raw.strip() if raw else ''
    if not raw:
        return None
    for fmt in ('%d/%m/%Y', '%Y-%m-%d'):
        try:
            return datetime.strptime(raw, fmt).date()
        except ValueError:
            continue
    return None


def parse_valor(raw: str):
    """Converte string para Decimal ou None."""
    raw = str(raw).strip() if raw else ''
    if not raw:
        return None
    try:
        return Decimal(raw.replace(',', '.'))
    except InvalidOperation:
        return None


class Command(BaseCommand):
    help = 'Importa pagamentos efetuados do JSON do Bubble.io'

    def add_arguments(self, parser):
        parser.add_argument('--dry-run', action='store_true', help='Simula sem guardar')
        parser.add_argument('--json', default=JSON_PATH, help='Caminho para o JSON')

    def handle(self, *args, **options):
        dry_run = options['dry_run']
        json_path = options['json']

        if dry_run:
            self.stdout.write(self.style.WARNING('=== MODO DRY-RUN ===\n'))

        if not os.path.exists(json_path):
            self.stderr.write(self.style.ERROR(f'Ficheiro não encontrado: {json_path}'))
            return

        with open(json_path, encoding='utf-8') as f:
            records = json.load(f)

        # Pré-carregar agenciados por email (todos os tenants)
        email_to_agenciado = {
            u.email.lower(): u
            for u in UserInfo.objects.only('id', 'email', 'nome_artistico', 'nome_completo')
            if u.email
        }
        self.stdout.write(f'Agenciados com email na BD: {len(email_to_agenciado)}\n')

        # Registar bubble_ids já existentes para evitar duplicados
        existentes = set(
            PagamentoEfetuado.objects
            .exclude(bubble_unique_id='')
            .values_list('bubble_unique_id', flat=True)
        )

        total = len(records)
        criados = duplicados = sem_match = erros = 0

        for i, rec in enumerate(records, 1):
            bubble_id = rec.get('unique id', '').strip()
            email = rec.get('usuario', '').strip().lower()
            nome_rv = rec.get('nome rv', '').strip()
            numero_rv = rec.get('numero rv', '').strip()
            descricao = rec.get('Data RV', '').strip()
            propostas = rec.get('propostas a pagar', '').strip()
            data_raw = rec.get('Data Pagamento', '')
            valor_raw = rec.get('valor rv', '')

            prefix = f'[{i:>4}/{total}]'

            # Saltar duplicados
            if bubble_id and bubble_id in existentes:
                self.stdout.write(f'{prefix} DUPLICADO — {nome_rv or email}')
                duplicados += 1
                continue

            data = parse_data(data_raw)
            valor = parse_valor(valor_raw)

            # Encontrar agenciado por email
            agenciado = email_to_agenciado.get(email) if email else None
            if not agenciado:
                sem_match += 1
                self.stdout.write(f'{prefix} SEM MATCH — {nome_rv} ({email})')

            self.stdout.write(
                f'{prefix} {nome_rv or email} — €{valor} — {data}'
                + (f' → {agenciado.nome_artistico or agenciado.nome_completo}' if agenciado else ' → sem agenciado')
            )

            if dry_run:
                criados += 1
                continue

            try:
                PagamentoEfetuado.objects.create(
                    user_info=agenciado,
                    valor=valor,
                    data_pagamento=data,
                    descricao=descricao,
                    nome_rv=nome_rv,
                    numero_rv=numero_rv,
                    email_usuario=email,
                    propostas_a_pagar=propostas,
                    bubble_unique_id=bubble_id,
                )
                if bubble_id:
                    existentes.add(bubble_id)
                criados += 1
            except Exception as e:
                self.stdout.write(self.style.ERROR(f'  → ERRO: {e}'))
                erros += 1

        self.stdout.write('\n' + '─' * 60)
        self.stdout.write(f'Total:         {total}')
        self.stdout.write(self.style.SUCCESS(f'Criados:       {criados}'))
        self.stdout.write(f'Duplicados:    {duplicados}')
        self.stdout.write(self.style.WARNING(f'Sem match BD:  {sem_match}'))
        self.stdout.write(self.style.ERROR(f'Erros:         {erros}'))
        if dry_run:
            self.stdout.write(self.style.WARNING('\n=== DRY-RUN — nada foi guardado ==='))
