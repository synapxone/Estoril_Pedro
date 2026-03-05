"""
Popula AgenciadoDia e CrowdDia a partir das listas de email em DiaFilmagem.

Usa os campos:
  - agenciados_escolhidos → AgenciadoDia (estado=escolhido)
  - agenciados_foi        → AgenciadoDia (estado=foi_filmagem, foi_filmagem=True)
  - crowds_lista          → CrowdDia

Cachets são copiados dos valores por dia (cachet_agenciado, cachet_em,
cachet_crowd, cachet_crowd_em). Registos já existentes são mantidos intactos.

Uso:
  python manage.py sync_participantes_dia
  python manage.py sync_participantes_dia --dry-run
  python manage.py sync_participantes_dia --only-foi
"""

from django.core.management.base import BaseCommand
from proposals.models import DiaFilmagem, AgenciadoDia, CrowdDia
from talents.models import UserInfo


def parse_emails(text):
    """Converte string CSV de emails numa lista limpa e lowercase."""
    if not text:
        return []
    return [e.strip().lower() for e in text.replace(';', ',').split(',') if e.strip()]


class Command(BaseCommand):
    help = 'Sincroniza AgenciadoDia e CrowdDia a partir das listas de texto dos DiaFilmagem'

    def add_arguments(self, parser):
        parser.add_argument(
            '--dry-run', action='store_true',
            help='Mostra o que seria feito sem gravar nada na base de dados',
        )
        parser.add_argument(
            '--only-foi', action='store_true',
            help='Só processa agenciados_foi (foram à filmagem), ignora agenciados_escolhidos',
        )

    def handle(self, *args, **options):
        dry_run = options['dry_run']
        only_foi = options['only_foi']

        if dry_run:
            self.stdout.write(self.style.WARNING('[DRY-RUN] Nenhuma alteração será gravada.\n'))

        # ── Carregar todos os UserInfo com email para lookup rápido ──────
        self.stdout.write('A carregar UserInfo...')
        email_map: dict[str, UserInfo] = {}
        for ui in UserInfo.objects.only('id', 'email', 'nome_artistico', 'nome_completo').exclude(email=''):
            if ui.email:
                email_map[ui.email.strip().lower()] = ui
        self.stdout.write(f'  {len(email_map)} agenciados com email encontrados\n')

        # ── Carregar todos os dias ────────────────────────────────────────
        dias = list(
            DiaFilmagem.objects.select_related('proposta')
            .prefetch_related('agenciados', 'crowds')
            .order_by('proposta_id', 'numero_dia')
        )
        self.stdout.write(f'A processar {len(dias)} dias de filmagem...\n')

        ag_criados = ag_existentes = ag_sem_match = 0
        cr_criados = cr_existentes = cr_sem_match = 0
        dias_processados = 0

        for dia in dias:
            escolhidos = set(parse_emails(dia.agenciados_escolhidos))
            foi_set = set(parse_emails(dia.agenciados_foi))
            crowds = set(parse_emails(dia.crowds_lista))

            emails_ag = foi_set if only_foi else (escolhidos | foi_set)

            if not emails_ag and not crowds:
                continue

            dias_processados += 1

            # IDs já presentes neste dia (evitar duplicados sem bater na BD por email)
            existing_ag_ids = set(dia.agenciados.values_list('user_info_id', flat=True))
            existing_cr_ids = set(dia.crowds.values_list('user_info_id', flat=True))

            # ── AgenciadoDia ─────────────────────────────────────────────
            for email in emails_ag:
                ui = email_map.get(email)
                if ui is None:
                    ag_sem_match += 1
                    continue
                if ui.id in existing_ag_ids:
                    ag_existentes += 1
                    continue
                if not dry_run:
                    AgenciadoDia.objects.create(
                        dia_filmagem=dia,
                        user_info=ui,
                        cachet_agenciado=dia.cachet_agenciado,
                        cachet_em_tipo_1=dia.cachet_em,
                        estado='foi_filmagem' if email in foi_set else 'escolhido',
                        foi_filmagem=email in foi_set,
                    )
                    existing_ag_ids.add(ui.id)
                ag_criados += 1

            # ── CrowdDia ─────────────────────────────────────────────────
            for email in crowds:
                ui = email_map.get(email)
                if ui is None:
                    cr_sem_match += 1
                    continue
                if ui.id in existing_cr_ids:
                    cr_existentes += 1
                    continue
                if not dry_run:
                    CrowdDia.objects.create(
                        dia_filmagem=dia,
                        user_info=ui,
                        cachet_crowd=dia.cachet_crowd,
                        cachet_em=dia.cachet_crowd_em,
                    )
                    existing_cr_ids.add(ui.id)
                cr_criados += 1

        # ── Sumário ───────────────────────────────────────────────────────
        prefix = '[DRY-RUN] ' if dry_run else ''
        self.stdout.write(self.style.SUCCESS(f'\n{prefix}Concluído — {dias_processados} dias processados\n'))
        self.stdout.write(f'  AgenciadoDia criados   : {ag_criados}')
        self.stdout.write(f'  AgenciadoDia existentes: {ag_existentes}')
        self.stdout.write(f'  Agenciados sem match   : {ag_sem_match}')
        self.stdout.write(f'  CrowdDia criados       : {cr_criados}')
        self.stdout.write(f'  CrowdDia existentes    : {cr_existentes}')
        self.stdout.write(f'  Crowds sem match       : {cr_sem_match}')
