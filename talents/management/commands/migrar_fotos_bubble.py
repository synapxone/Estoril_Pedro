import csv
import os
import tempfile
from urllib.parse import unquote, urlparse

import requests
from django.core.files import File
from django.core.management.base import BaseCommand

from talents.models import UserInfo

CSV_PATH = os.path.join(
    os.path.dirname(__file__),
    '../../../ficheiros/export_All-User-Infos-fotos-perfil_2026-02-24_16-29-39.csv',
)


def fix_url(raw: str) -> str:
    """Adiciona https: a URLs que começam com // e devolve a URL limpa."""
    raw = raw.strip()
    if raw.startswith('//'):
        return 'https:' + raw
    return raw


def extensao_da_url(url: str) -> str:
    """Extrai a extensão do ficheiro da URL (sem query string)."""
    path = urlparse(url).path
    _, ext = os.path.splitext(unquote(path))
    return ext.lower() if ext else '.jpg'


class Command(BaseCommand):
    help = 'Migra fotos de perfil do Bubble.io para o campo foto_perfil dos agenciados'

    def add_arguments(self, parser):
        parser.add_argument(
            '--dry-run',
            action='store_true',
            help='Simula a migração sem guardar nada',
        )
        parser.add_argument(
            '--csv',
            default=CSV_PATH,
            help='Caminho para o ficheiro CSV (padrão: ficheiros/export_All-User-Infos-fotos-perfil_...csv)',
        )

    def handle(self, *args, **options):
        dry_run = options['dry_run']
        csv_path = options['csv']

        if dry_run:
            self.stdout.write(self.style.WARNING('=== MODO DRY-RUN — nada será guardado ===\n'))

        if not os.path.exists(csv_path):
            self.stderr.write(self.style.ERROR(f'CSV não encontrado: {csv_path}'))
            return

        total = sucesso = sem_match = erros = sem_foto = ja_tem = 0

        with open(csv_path, newline='', encoding='utf-8') as f:
            reader = csv.DictReader(f)
            rows = list(reader)

        total = len(rows)
        self.stdout.write(f'Total de linhas no CSV: {total}\n')

        for i, row in enumerate(rows, 1):
            bubble_id = row.get('unique id', '').strip()
            foto_raw = row.get('foto perfil', '').strip()

            prefix = f'[{i:>4}/{total}] bubble_id={bubble_id[:30]}'

            if not bubble_id:
                self.stdout.write(f'{prefix} — IGNORADO (sem bubble_id)')
                erros += 1
                continue

            if not foto_raw:
                self.stdout.write(f'{prefix} — SEM FOTO no CSV')
                sem_foto += 1
                continue

            # Encontrar agenciado pelo bubble_unique_id
            # Usamos .only() para evitar carregar campos DecimalField com dados inválidos na BD
            try:
                agenciado = UserInfo.objects.only(
                    'id', 'bubble_unique_id', 'nome_completo', 'nome_artistico', 'foto_perfil'
                ).get(bubble_unique_id=bubble_id)
            except UserInfo.DoesNotExist:
                self.stdout.write(f'{prefix} — SEM MATCH na BD')
                sem_match += 1
                continue
            except UserInfo.MultipleObjectsReturned:
                self.stdout.write(self.style.WARNING(f'{prefix} — MÚLTIPLOS registos com o mesmo bubble_id'))
                erros += 1
                continue

            nome = agenciado.nome_artistico or agenciado.nome_completo

            # Se já tem foto e não é dry-run, podemos querer substituir mesmo assim
            if agenciado.foto_perfil:
                ja_tem += 1
                self.stdout.write(f'{prefix} — {nome} — JÁ TEM foto (a substituir)')

            url = fix_url(foto_raw)
            self.stdout.write(f'{prefix} — {nome} — URL: {url[:70]}...')

            if dry_run:
                sucesso += 1
                continue

            # Download da imagem
            try:
                resp = requests.get(url, timeout=30, stream=True)
                resp.raise_for_status()
            except requests.RequestException as e:
                self.stdout.write(self.style.ERROR(f'  → ERRO download: {e}'))
                erros += 1
                continue

            ext = extensao_da_url(url)
            nome_ficheiro = f'bubble_{bubble_id}{ext}'

            # Guardar em ficheiro temporário e depois no campo ImageField
            try:
                with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tmp:
                    for chunk in resp.iter_content(chunk_size=8192):
                        tmp.write(chunk)
                    tmp_path = tmp.name

                with open(tmp_path, 'rb') as f_img:
                    agenciado.foto_perfil.save(nome_ficheiro, File(f_img), save=True)

                os.unlink(tmp_path)
                self.stdout.write(self.style.SUCCESS(f'  → OK guardado como {nome_ficheiro}'))
                sucesso += 1
            except Exception as e:
                self.stdout.write(self.style.ERROR(f'  → ERRO ao guardar: {e}'))
                erros += 1
                try:
                    os.unlink(tmp_path)
                except Exception:
                    pass

        # Resumo final
        self.stdout.write('\n' + '─' * 60)
        self.stdout.write(f'Total linhas:   {total}')
        self.stdout.write(self.style.SUCCESS(f'Sucesso:        {sucesso}'))
        self.stdout.write(self.style.WARNING(f'Sem match BD:   {sem_match}'))
        self.stdout.write(f'Sem foto CSV:   {sem_foto}')
        self.stdout.write(f'Já tinham foto: {ja_tem}')
        self.stdout.write(self.style.ERROR(f'Erros:          {erros}'))
        if dry_run:
            self.stdout.write(self.style.WARNING('\n=== DRY-RUN concluído — nenhuma alteração foi feita ==='))
