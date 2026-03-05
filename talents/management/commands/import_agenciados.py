import csv
import os
from datetime import datetime
from decimal import Decimal, InvalidOperation

from django.core.management.base import BaseCommand
from django.db import transaction

from accounts.models import Tenant
from talents.models import (
    Departamento, Etiqueta, HabilidadeDanca, HabilidadeDesporto,
    HabilidadeLuta, HabilidadeMusica, HabilidadeOutros, Idioma,
    Nota, UserInfo,
)


class Command(BaseCommand):
    help = 'Importa agenciados a partir de um ficheiro CSV exportado do Bubble.io'

    def add_arguments(self, parser):
        parser.add_argument('csv_file', type=str, help='Caminho para o ficheiro CSV')
        parser.add_argument('--tenant-id', type=int, default=1, help='ID do tenant (default: 1)')
        parser.add_argument(
            '--update',
            action='store_true',
            help='Atualizar registos existentes (por bubble_unique_id) em vez de ignorar',
        )

    # ------------------------------------------------------------------ helpers

    def parse_bool(self, val):
        return val.strip().lower() in ('yes', 'true', '1', 'sim')

    def parse_date(self, val):
        if not val or not val.strip():
            return None
        val = val.strip()
        for fmt in ('%b %d, %Y %I:%M %p', '%b %d, %Y', '%Y-%m-%d'):
            try:
                return datetime.strptime(val, fmt).date()
            except ValueError:
                pass
        return None

    def parse_decimal(self, val):
        if not val or not val.strip():
            return None
        try:
            return Decimal(val.strip().replace(',', '.'))
        except InvalidOperation:
            return None

    def parse_int(self, val):
        if not val or not val.strip():
            return None
        try:
            return int(val.strip())
        except ValueError:
            return None

    def map_genero(self, val):
        return {
            'Masculino': 'Masculino',
            'Feminino': 'Feminino',
            'No-binário': 'Nao-binario',
            'Não-Binário': 'Nao-binario',
            'Não-binário': 'Nao-binario',
        }.get(val.strip(), '')

    def map_etnia(self, val):
        return {
            'Caucasiano': 'Caucasiano',
            'Africano': 'Africano',
            'Latino': 'Latino',
            'Latina': 'Latino',
            'Asiatico': 'Asiatico',
            'Asiático': 'Asiatico',
            'Indiano / Médio Oriente': 'Indiano_Medio_Oriente',
            'Indiano': 'Indiano_Medio_Oriente',
        }.get(val.strip(), '')

    def map_alimentacao(self, val):
        v = val.strip().lower()
        if not v:
            return ''
        if 'omn' in v:
            return 'Omnivoro'
        if 'flexitar' in v:
            return 'Flexitariano'
        if 'pescetarian' in v:
            return 'Pescetariano'
        if 'vegetarian' in v:
            return 'Vegetariano'
        if 'vegan' in v:
            return 'Vegan'
        if 'macrob' in v:
            return 'Macrobiotico'
        return ''

    def map_estado(self, val):
        return {
            'Disponível': 'disponivel',
            'Indisponível': 'indisponivel',
            'Rescindido': 'rescindido',
            'Apagado': 'apagado',
            'Fazer Contacto': 'fazer_contacto',
            'Necessita de Aprovação': 'necessita_aprovacao',
        }.get(val.strip(), 'disponivel')

    def map_cor_cabelo(self, val):
        v = val.strip()
        for key, mapped in {
            'Castanho': 'Castanho', 'Preto': 'Preto', 'Loiro': 'Loiro',
            'Grisalho': 'Grisalho', 'Cinza': 'Grisalho', 'Ruivo': 'Ruivo',
            'Branco': 'Branco', 'Careca': 'Careca', 'Colorido': 'Colorido',
        }.items():
            if key.lower() in v.lower():
                return mapped
        return ''

    def map_tipo_cabelo(self, val):
        return {
            'Liso': 'Liso', 'Ondulado': 'Ondulado', 'Encaracolado': 'Encaracolado',
            'Afro': 'Afro', 'Careca': 'Careca', 'Tranças': 'Trancas',
            'Rastas': 'Rastas',
        }.get(val.strip(), '')

    def map_tipo_id(self, val):
        return {
            'AR': 'AR', 'CC': 'CC',
            'Passaport': 'Passaporte', 'Passaporte': 'Passaporte',
        }.get(val.strip(), '')

    def map_como_conheceu(self, val):
        return {
            'Instagram': 'Instagram',
            'Facebook': 'Facebook',
            'Amigos ou Familiares': 'Amigos_Familiares',
            'Google': 'Google',
            'Pesquisa internet': 'Google',
            'Recomendação da Equipa': 'Recomendacao_Equipa',
            'Recomendação da nossa equipa': 'Recomendacao_Equipa',
            'Outra': 'Outros',
        }.get(val.strip(), '')

    # ------------------------------------------------------------------ handle

    def handle(self, *args, **options):
        csv_path = options['csv_file']
        if not os.path.exists(csv_path):
            self.stderr.write(self.style.ERROR(f'Ficheiro não encontrado: {csv_path}'))
            return

        try:
            tenant = Tenant.objects.get(id=options['tenant_id'])
        except Tenant.DoesNotExist:
            self.stderr.write(self.style.ERROR(f'Tenant {options["tenant_id"]} não existe.'))
            return

        self.stdout.write(f'Tenant: {tenant.nome}')

        with open(csv_path, newline='', encoding='utf-8') as f:
            rows = list(csv.DictReader(f))

        self.stdout.write(f'Total de registos no CSV: {len(rows)}')

        created = updated = skipped = errors = 0

        with transaction.atomic():
            for i, row in enumerate(rows):
                try:
                    nome_completo = row.get('nome completo', '').strip()
                    if not nome_completo:
                        skipped += 1
                        continue

                    email = row.get('email', '').strip()
                    if not email:
                        email = f'sem-email-{i + 2}@placeholder.local'

                    bubble_id = row.get('unique id', '').strip()

                    # Verificar duplicado
                    existing = None
                    if bubble_id:
                        existing = UserInfo.objects.filter(
                            bubble_unique_id=bubble_id, tenant=tenant
                        ).first()

                    if existing and not options['update']:
                        skipped += 1
                        continue

                    fields = {
                        'tenant': tenant,
                        # Informação pessoal
                        'nome_completo': nome_completo,
                        'nome_artistico': row.get('nome artistico', '').strip(),
                        'data_nascimento': self.parse_date(row.get('data nascimento', '')),
                        'idade': self.parse_int(row.get('idade', '')),
                        'genero': self.map_genero(row.get('genero', '')),
                        'etnia': self.map_etnia(row.get('etnia', '')),
                        # Contactos
                        'email': email,
                        'telemovel': row.get('telemovel', '').strip(),
                        'whatsapp': row.get('whatsapp', '').strip(),
                        'instagram': row.get('instagram', '').strip(),
                        # Morada
                        'morada': row.get('morada', '').strip(),
                        'localidade': row.get('localidade', '').strip(),
                        'codigo_postal': row.get('codigo postal', '').strip(),
                        'pais_residencia': row.get('pais residencia', '').strip(),
                        'nacionalidade': row.get('nacionalidade', '').strip(),
                        # Documentos
                        'nif': row.get('nif', '').strip(),
                        'nif_responsavel': row.get('nif responsavel', '').strip(),
                        'numero_identificacao': row.get('numero identificação', '').strip(),
                        'tipo_identificacao': self.map_tipo_id(row.get('tipo identificação', '')),
                        'iban': row.get('iban', '').strip(),
                        'nome_responsavel': row.get('nome responsavel', '').strip(),
                        # Características físicas
                        'altura': self.parse_decimal(row.get('altura', '')),
                        'peso': self.parse_decimal(row.get('peso', '')),
                        'cor_cabelo': self.map_cor_cabelo(row.get('cor cabelo', '')),
                        'tipo_cabelo': self.map_tipo_cabelo(row.get('tipo cabelo', '')),
                        'cor_olhos': row.get('cor olhos', '').strip(),
                        # Roupa
                        'camisa': row.get('camisa', '').strip(),
                        'camisa_menor': row.get('camisa menor', '').strip(),
                        'casaco': row.get('casaco', '').strip(),
                        'casaco_menor': row.get('casaco menor', '').strip(),
                        'calca': row.get('calça', '').strip(),
                        'calca_menor': row.get('calça menor', '').strip(),
                        'sapato': row.get('sapato', '').strip(),
                        # Booleans
                        'tem_tattoo': self.parse_bool(row.get('tem tattoo', '')),
                        'onde_tattoo': row.get('onde tattoo', '').strip(),
                        'tem_piercing': self.parse_bool(row.get('tem piercing', '')),
                        'onde_piercing': row.get('onde piercing', '').strip(),
                        'carta_carro': self.parse_bool(row.get('carta carro?v2', '')),
                        'carta_mota': self.parse_bool(row.get('carta mota?v2', '')),
                        'carta_mota_125cc': self.parse_bool(row.get('carta 125?v2', '')),
                        'carta_pesados': self.parse_bool(row.get('carta pesados?v2', '')),
                        'carta_patrao_local': self.parse_bool(row.get('carta patrão local?v2', '')),
                        'inscricao_confirmada': self.parse_bool(row.get('inscricao_confirmada', '')),
                        'composite_aprovado': self.parse_bool(row.get('composite_aprovado', '')),
                        'declaracao_autorizacao': self.parse_bool(row.get('declaracao_autorizacao', '')),
                        'foto1_validada': self.parse_bool(row.get('foto1_validada', '')),
                        'foto2_validada': self.parse_bool(row.get('foto2_validada', '')),
                        'foto3_validada': self.parse_bool(row.get('foto3_validada', '')),
                        'foto4_validada': self.parse_bool(row.get('foto4_validada', '')),
                        'foto5_validada': self.parse_bool(row.get('foto5_validada', '')),
                        'foto6_validada': self.parse_bool(row.get('foto6_validada', '')),
                        'foto7_validada': self.parse_bool(row.get('foto7_validada', '')),
                        'foto8_validada': self.parse_bool(row.get('foto8_validada', '')),
                        'foto_perfil_check': self.parse_bool(row.get('foto_perfil_check', '')),
                        # Alergias e alimentação
                        'tem_alergia': row.get('tem alergia', '').strip(),
                        'qual_alergia': row.get('qual alergia', '').strip(),
                        'alimentacao': self.map_alimentacao(row.get('alimentação', '')),
                        # Outras
                        'ocupacao': row.get('ocupação', '').strip(),
                        'amigo_de': row.get('amigo de?', '').strip(),
                        'outra_agencia': row.get('outra agencia', '').strip(),
                        'que_outra_agencia': row.get('que outra agencia', '').strip(),
                        'como_conheceu_agencia': self.map_como_conheceu(row.get('conhecer agencia', '')),
                        'habilidade_outra': row.get('habilidade outra', '').strip(),
                        # Financeiro
                        'modo_pagamento': row.get('Modo de pagamento', '').strip(),
                        'observacoes_financeiro': row.get('observacoes_financeiro', '').strip(),
                        'valor_ultimo_pagamento': self.parse_decimal(row.get('valor ultimo pagamento', '')),
                        # Horas extra
                        'hora_extra_dia_1': self.parse_decimal(row.get('hora extra dia 1', '')),
                        'tem_hora_extra_dia_1': self.parse_bool(row.get('tem hora extra dia 1?', '')),
                        'hora_extra_dia_2': self.parse_decimal(row.get('hora extra dia 2', '')),
                        'hora_extra_dia_3': self.parse_decimal(row.get('hora extra dia 3', '')),
                        'hora_extra_dia_4': self.parse_decimal(row.get('hora extra dia 4', '')),
                        'hora_extra_dia_5': self.parse_decimal(row.get('hora extra dia 5', '')),
                        'hora_extra_dia_6': self.parse_decimal(row.get('hora extra dia 6', '')),
                        'hora_extra_dia_7': self.parse_decimal(row.get('hora extra dia 7', '')),
                        # Datas
                        'data_rescisao': self.parse_date(row.get('data de rescisão', '')),
                        'indisponivel_ate': self.parse_date(row.get('indisponivel ate', '')),
                        'email_fotos_data_envio': self.parse_date(row.get('email_fotos_data_envio', '')),
                        # Códigos
                        'codigo_pais_telemovel': row.get('codigo_pais_telemovel', '').strip(),
                        'codigo_pais_whatsapp': row.get('codigo_pais_whatsapp', '').strip(),
                        'cp_3digitos': row.get('cp_3digitos', '').strip(),
                        'cp_4digitos': row.get('cp_4digitos', '').strip(),
                        # IDs e índices
                        'numeracao': self.parse_int(row.get('numeracao', '')),
                        'id_field': self.parse_int(row.get('id', '')),
                        'temp_order': self.parse_int(row.get('temp_order', '')) or 0,
                        'session_id': row.get('session_id', '').strip(),
                        'submission_id': row.get('submission id', '').strip(),
                        # Novos campos
                        'estado': self.map_estado(row.get('estado', '')),
                        'bubble_unique_id': bubble_id,
                        'pdf_inscricao_url': row.get('pdf_inscricao_url', '').strip(),
                        # Fotos (URLs do CDN Bubble)
                        'foto_perfil': row.get('foto perfil', '').strip(),
                        'composite': row.get('composite', '').strip(),
                        'foto_rosto_sorriso': row.get('foto 1 rosto sorrir', '').strip(),
                        'foto_corpo_inteiro': row.get('foto 2 corpo inteiro', '').strip(),
                        'foto_rosto_serio': row.get('foto 3 rosto serio', '').strip(),
                        'foto_dia_a_dia_1': row.get('foto 4 dia a dia', '').strip(),
                        'foto_dia_a_dia_2': row.get('foto 5 dia a dia', '').strip(),
                        'foto_dia_a_dia_3': row.get('foto 6 dia a dia', '').strip(),
                        'foto_dia_a_dia_4': row.get('foto 7 dia a dia', '').strip(),
                        'foto_dia_a_dia_5': row.get('foto 8 dia a dia', '').strip(),
                        # Status de aprovação
                        'status': 'approved',
                    }

                    if existing:
                        # Atualizar existente
                        for k, v in fields.items():
                            if k != 'tenant':
                                setattr(existing, k, v)
                        existing.save()
                        obj = existing
                        updated += 1
                    else:
                        obj = UserInfo.objects.create(**fields)
                        created += 1

                    # Substituir data_inscricao pelo valor original do CSV
                    data_insc = self.parse_date(row.get('data inscrição', ''))
                    if data_insc:
                        UserInfo.objects.filter(pk=obj.pk).update(data_inscricao=data_insc)

                    # ---- Registos relacionados (só para novos ou ao atualizar) ----

                    if existing and options['update']:
                        obj.notas.all().delete()
                        obj.departamentos.all().delete()
                        obj.etiquetas.all().delete()
                        obj.idiomas_falas.all().delete()
                        obj.habilidades_danca.all().delete()
                        obj.habilidades_desporto.all().delete()
                        obj.habilidades_luta.all().delete()
                        obj.habilidades_musica.all().delete()
                        obj.habilidades_outros.all().delete()

                    notas_text = row.get('notas', '').strip()
                    if notas_text:
                        Nota.objects.create(user_info=obj, texto=notas_text)

                    for dep in row.get('departamentos', '').split(','):
                        dep = dep.strip()
                        if dep and dep.lower() != 'tudo':
                            Departamento.objects.create(user_info=obj, nome=dep)

                    for etq in row.get('etiqueta', '').split(','):
                        etq = etq.strip()
                        if etq:
                            Etiqueta.objects.create(user_info=obj, nome=etq)

                    # Idiomas: coluna "idiomas falas" com separador ";"
                    for idioma in row.get('idiomas falas', '').split(';'):
                        idioma = idioma.strip()
                        if idioma:
                            Idioma.objects.create(user_info=obj, nome=idioma)

                    for danca in row.get('lista_dancas', '').split(','):
                        danca = danca.strip()
                        if danca:
                            HabilidadeDanca.objects.create(user_info=obj, tipo=danca)

                    for desp in row.get('lista_desportos', '').split(','):
                        desp = desp.strip()
                        if desp:
                            HabilidadeDesporto.objects.create(user_info=obj, tipo=desp)

                    for luta in row.get('lista_lutas', '').split(','):
                        luta = luta.strip()
                        if luta:
                            HabilidadeLuta.objects.create(user_info=obj, tipo=luta)

                    for mus in row.get('lista_musica', '').split(','):
                        mus = mus.strip()
                        if mus:
                            HabilidadeMusica.objects.create(user_info=obj, instrumento=mus)

                    for outra in row.get('lista_outras_habilidades', '').split(','):
                        outra = outra.strip()
                        if outra:
                            HabilidadeOutros.objects.create(user_info=obj, tipo=outra)

                    if (created + updated) % 200 == 0:
                        self.stdout.write(f'  {created + updated} registos processados...')

                except Exception as e:
                    errors += 1
                    self.stderr.write(self.style.ERROR(f'Erro na linha {i + 2}: {e}'))

        self.stdout.write(self.style.SUCCESS(
            f'\nImportação concluída: {created} criados, {updated} atualizados, '
            f'{skipped} ignorados, {errors} erros.'
        ))
