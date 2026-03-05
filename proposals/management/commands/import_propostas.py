import json
import os
from datetime import datetime

from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from accounts.models import Tenant
from proposals.models import PropostaFig, DiaFilmagem

ESTADO_MAP = {
    'Aguardar INF Filmagem': 'aguardar_inf',
    'Aguardar Seleção': 'aguardar_selecao',
    'Em Produção': 'em_producao',
    'Faturado': 'faturado',
    'Fecho Enviado': 'fecho_enviado',
    'Filmagem Concluida': 'filmagem_concluida',
    'Pago / Concluido': 'pago_concluido',
    'Sem Selecionados': 'sem_selecionados',
}

# Per-day field mappings: day_number -> {internal_key: json_key}
DAY_FIELDS = {
    1: {
        'agenciados_pre': '1ª dia agenciados',
        'escolhidos': '1º dia escolhidos',
        'foi': '1º dia escolhidos foi?',
        'sos': '1º dia SOS',
        'backups': 'Backups dia 1',
        'crowds': 'Crowds dia 1',
        'sos_nao_agenc': 'SOS e nao agenciados dia 1',
        'data_filmagem': 'data filmagem dia 1',
        'cachet_agenciado': 'Cachet agenciado dia 1',
        'cachet_em': 'Cachet EM dia 1',
        'cachet_crowd': 'Cachet crowd dia 1',
        'cachet_crowd_em': 'Cachet crowd EM dia 1',
        'tipo': 'tipo 1',
        'hora_extra': 'hora extra dia 1',
        'hora_extra_backup': 'hora extra dia 1 backup',
        'hora_extra_crowd': 'hora extra dia 1 Crowd',
        'num_horas_extra': 'numero horas extra dia 1',
        'num_horas_extra_crowd': 'numero horas extra Crowd dia 1',
        'valor_hora_extra': 'valor hora extra dia 1',
        'valor_hora_extra_em': 'valor hora extra dia 1 EM',
        'valor_hora_extra_crowd': 'valor hora extra Crowd dia 1',
        'valor_hora_extra_crowd_em': 'valor hora extra Crowd dia 1 EM',
        'cachet_nota': 'cachet nota 1',
        'data_check': 'data1_check',
        'data_check_crowd': 'data1_check_crowd',
    },
    2: {
        'agenciados_pre': '2º dia agenciados',
        'escolhidos': '2º dia escolhidos',
        'foi': '2º dia escolhidos foi?',
        'sos': '2º dia SOS',
        'backups': 'Backups dia 2',
        'crowds': 'Crowds dia 2',
        'sos_nao_agenc': 'SOS e nao agenciados dia 2',
        'data_filmagem': 'data filmagem dia 2',
        'cachet_agenciado': 'Cachet agenciado dia 2',
        'cachet_em': 'Cachet EM dia 2',
        'cachet_crowd': 'Cachet crowd dia 2',
        'cachet_crowd_em': 'Cachet crowd EM dia 2',
        'tipo': 'tipo 2',
        'hora_extra': 'hora extra dia 2',
        'hora_extra_backup': 'hora extra dia 2 backup',
        'hora_extra_crowd': 'hora extra dia 2 Crowd',
        'num_horas_extra': 'numero horas extra dia 2',
        'num_horas_extra_crowd': 'numero horas extra Crowd dia 2',
        'valor_hora_extra': 'valor hora extra dia 2',
        'valor_hora_extra_em': 'valor hora extra dia 2 EM',
        'valor_hora_extra_crowd': 'valor hora extra Crowd dia 2',
        'valor_hora_extra_crowd_em': 'valor hora extra Crowd dia 2 EM',
        'cachet_nota': 'cachet nota 2',
        'data_check': 'data2_check',
        'data_check_crowd': 'data2_check_crowd',
    },
    3: {
        'agenciados_pre': '3º dia agenciados',
        'escolhidos': '3º dia escolhidos',
        'foi': '3º dia escolhidos foi?',
        'sos': '3º dia SOS',
        'backups': 'Backups dia 3',
        'crowds': 'Crowds dia 3',
        'sos_nao_agenc': 'SOS e nao agenciados dia 3',
        'data_filmagem': 'data filmagem dia 3',
        'cachet_agenciado': 'Cachet agenciado dia 3',
        'cachet_em': 'Cachet EM dia 3',
        'cachet_crowd': 'Cachet crowd dia 3',
        'cachet_crowd_em': 'Cachet crowd EM dia 3',
        'tipo': 'tipo 3',
        'hora_extra': 'hora extra dia 3',
        'hora_extra_backup': 'hora extra dia 3 backup',
        'hora_extra_crowd': 'hora extra dia 3 Crowd',
        'num_horas_extra': 'numero horas extra dia 3',
        'num_horas_extra_crowd': 'numero horas extra Crowd dia 3',
        'valor_hora_extra': 'valor hora extra dia 3',
        'valor_hora_extra_em': 'valor hora extra dia 3 EM',
        'valor_hora_extra_crowd': 'valor hora extra Crowd dia 3',
        'valor_hora_extra_crowd_em': 'valor hora extra Crowd dia 3 EM',
        'cachet_nota': 'cachet nota 3',
        'data_check': 'data3_check',
        'data_check_crowd': 'data3_check_crowd',
    },
    4: {
        'agenciados_pre': '4º dia agenciados',
        'escolhidos': '4º dia escolhidos',
        'foi': '4º dia escolhidos foi?',
        'sos': '4º dia SOS',
        'backups': 'Backups dia 4',
        'crowds': 'Crowds dia 4',
        'sos_nao_agenc': 'SOS e nao agenciados dia 4',
        'data_filmagem': 'data filmagem dia 4',
        'cachet_agenciado': 'Cachet agenciado dia 4',
        'cachet_em': 'Cachet EM dia 4',
        'cachet_crowd': 'Cachet crowd dia 4',
        'cachet_crowd_em': 'Cachet crowd EM dia 4',
        'tipo': 'tipo 4',
        'hora_extra': 'hora extra dia 4',
        'hora_extra_backup': 'hora extra dia 4 backup',
        'hora_extra_crowd': 'hora extra dia 4 Crowd',
        'num_horas_extra': 'numero horas extra dia 4',
        'num_horas_extra_crowd': 'numero horas extra Crowd dia 4',
        'valor_hora_extra': 'valor hora extra dia 4',
        'valor_hora_extra_em': 'valor hora extra dia 4 EM',
        'valor_hora_extra_crowd': 'valor hora extra Crowd dia 4',
        'valor_hora_extra_crowd_em': 'valor hora extra Crowd dia 4 EM',
        'cachet_nota': 'cachet nota 4',
        'data_check': 'data4_check',
        'data_check_crowd': 'data4_check_crowd',
    },
}

# All total_* keys that go into PropostaFig.totais
TOTAL_KEYS_GERAL = [
    'total_geral_c_h_extra_faturado', 'total_geral_c_h_extra_selecionado',
    'total_geral_EM_c_h_extra_selecionado', 'total_geral_EM_selecionado',
    'total_geral_faturado', 'total_geral_selecionado',
    'total_h_extra_geral_faturado', 'total_h_extra_geral_selecionado',
    'total_nmr_agenc_faturado', 'total_nmr_agenc_selecionado',
    'total_nmr_back_faturado', 'total_nmr_back_selecionado',
    'total_nmr_crowds_faturado', 'total_nmr_crowds_selecionado',
    'total_nmr_geral_faturado', 'total_nmr_geral_selecionado',
    'total_nmr_h_extra_agenc_dia1_faturado', 'total_nmr_h_extra_agenci_dia2_faturado',
    'total_nmr_h_extra_agenc_dia3_faturado', 'total_nmr_h_extra_agenc_dia4_faturado',
    'total_nmr_h_extra_back_dia1_faturado', 'total_nmr_h_extra_back_dia2_faturado',
    'total_nmr_h_extra_back_dia3_faturado', 'total_nmr_h_extra_back_dia4_faturado',
    'total_nmr_h_extra_crowds_dia1_faturado', 'total_nmr_h_extra_crowds_dia2_faturado',
    'total_nmr_h_extra_crowds_dia3_faturado', 'total_nmr_h_extra_crowds_dia4_faturado',
    'total_lucro_EM',
]

# Per-day total keys template (replace {n} with day number)
TOTAL_KEYS_DIA_TEMPLATE = [
    'total_agenc_dia{n}_EM_selecionado', 'total_agenc_dia{n}_faturado', 'total_agenc_dia{n}_selecionado',
    'total_back_dia{n}_EM_selecionado', 'total_back_dia{n}_faturado', 'total_back_dia{n}_selecionado',
    'total_crowds_dia{n}_EM_selecionado', 'total_crowds_dia{n}_faturado', 'total_crowds_dia{n}_selecionado',
    'total_dia{n}_EM_selecionado', 'total_dia{n}_faturado', 'total_dia{n}_selecionado',
    'total_h_extra_agenc_dia{n}_faturado', 'total_h_extra_agenc_dia{n}_selecionado',
    'total_h_extra_back_dia{n}_faturado', 'total_h_extra_back_dia{n}_selecionado',
    'total_h_extra_crowds_dia{n}_faturado', 'total_h_extra_crowds_dia{n}_selecionado',
    'total_h_extra_dia{n}_faturado', 'total_h_extra_dia{n}_selecionado',
    'total_nmr_agenc_dia{n}_faturado', 'total_nmr_agenc_dia{n}_selecionado',
    'total_nmr_back_dia{n}_faturado', 'total_nmr_back_dia{n}_selecionado',
    'total_nmr_crowds_dia{n}_faturado', 'total_nmr_crowds_dia{n}_selecionado',
    'total_nmr_dia{n}_faturado', 'total_nmr_dia{n}_selecionado',
]


def parse_datetime(s):
    if not s:
        return None
    for fmt in ['%b %d, %Y %I:%M %p', '%b %d, %Y %I:%M %p']:
        try:
            return datetime.strptime(s.strip(), fmt)
        except ValueError:
            pass
    return None


def parse_date(s):
    dt = parse_datetime(s)
    return dt.date() if dt else None


def safe_decimal(s):
    if not s:
        return None
    try:
        val = float(str(s).replace(',', '.'))
        return val if val != 0 else None
    except (ValueError, TypeError):
        return None


def has_day_data(rec, day_num):
    """Return True if this day has any meaningful data."""
    fields = DAY_FIELDS[day_num]
    for key in ('agenciados_pre', 'escolhidos', 'foi', 'backups', 'crowds', 'data_filmagem', 'cachet_agenciado'):
        if rec.get(fields[key], '').strip():
            return True
    return False


class Command(BaseCommand):
    help = 'Importa propostas do ficheiro JSON exportado do Bubble.io'

    def add_arguments(self, parser):
        parser.add_argument(
            '--file',
            default='ficheiros/export_All-Propostas-figs-modified_2026-02-22_11-24-42.json',
            help='Caminho para o ficheiro JSON',
        )
        parser.add_argument(
            '--tenant-slug',
            default='estoril-models',
            help='Slug do tenant destino',
        )
        parser.add_argument(
            '--clear',
            action='store_true',
            help='Apagar propostas importadas anteriormente antes de importar',
        )

    def handle(self, *args, **options):
        json_path = options['file']
        if not os.path.isabs(json_path):
            json_path = os.path.join(os.getcwd(), json_path)

        if not os.path.exists(json_path):
            raise CommandError(f'Ficheiro não encontrado: {json_path}')

        try:
            tenant = Tenant.objects.get(slug=options['tenant_slug'])
        except Tenant.DoesNotExist:
            raise CommandError(f"Tenant '{options['tenant_slug']}' não encontrado.")

        self.stdout.write(f'Tenant: {tenant.nome}')

        with open(json_path, encoding='utf-8') as f:
            data = json.load(f)

        self.stdout.write(f'Registos no JSON: {len(data)}')

        if options['clear']:
            deleted, _ = PropostaFig.objects.filter(
                tenant=tenant,
                unique_id_bubble__isnull=False,
            ).exclude(unique_id_bubble='').delete()
            self.stdout.write(f'Apagadas {deleted} propostas anteriores.')

        count = 0
        skipped = 0

        with transaction.atomic():
            for rec in data:
                nome = rec.get('nome', '').strip()
                if not nome:
                    skipped += 1
                    continue

                estado_raw = rec.get('estado', '')
                estado = ESTADO_MAP.get(estado_raw, 'aguardar_inf')

                # Build totais dict (geral)
                totais = {}
                for key in TOTAL_KEYS_GERAL:
                    val = rec.get(key, '')
                    if val:
                        totais[key] = val

                proposta = PropostaFig(
                    tenant=tenant,
                    nome=nome,
                    produtora=rec.get('produtora', ''),
                    descricao=rec.get('descricao', ''),
                    estado=estado,
                    unique_id_bubble=rec.get('unique id', ''),
                    id_pasta_principal=rec.get('id_pasta_principal', ''),
                    email_enviado=rec.get('email enviado', ''),
                    composite=rec.get('composite', ''),
                    fotos=rec.get('fotos', ''),
                    comprovativo_pagamento=rec.get('comprovativo pagamento', ''),
                    pdf_fecho=rec.get('PDF fecho', ''),
                    pdf_fecho_pro=rec.get('PDF FECHO PRO', ''),
                    participantes_adicionados=rec.get('participantes adicionados', ''),
                    selecionados=rec.get('selecionados', ''),
                    agenciado_pago=rec.get('agenciado pago?', ''),
                    agenciados_todos_pagos=rec.get('agenciados todos pagos?', ''),
                    todos_user_infos_pagaram=rec.get('todos_user_infos_pagaram', ''),
                    data_pagamento=rec.get('data do pagamento', ''),
                    data_ultimo_pagamento=rec.get('data ultimo pagamento', ''),
                    ultimo_valor_pago=rec.get('ultimo valor pago', ''),
                    finance_valor_agenciados_pago=rec.get('finance_valor_agenciados_pago', ''),
                    valor_total_pago_c_iva=rec.get('valor_total_pago_c_iva', ''),
                    observacoes_financeiro=rec.get('observações financeiro', ''),
                    facturas_notas=rec.get('facturas_notas', ''),
                    lucro_total_em=rec.get('lucro total EM', ''),
                    total_lucro_em=rec.get('total_lucro_EM', ''),
                    data_pagamento_faturas=rec.get('data pagamento faturas', ''),
                    total_valor_iva_todas_faturas=rec.get('total_valor_iva_todas_faturas', ''),
                    total_valor_recebido_todas_faturas=rec.get('total_valor_recebido_todas_faturas', ''),
                    # Fatura 1
                    nome_factura_1=rec.get('nome_factura1', ''),
                    data_emissao_factura_1=rec.get('data emissao factura 1', ''),
                    valor_s_iva_factura_1=rec.get('valor_s_iva_factura1', ''),
                    valor_iva_factura_1=rec.get('valor_IVA_factura1', ''),
                    valor_total_factura_1=rec.get('valor_total_factura1', ''),
                    total_valor_iva_fatura_1=rec.get('total_valor_iva_fatura1', ''),
                    total_valor_recebido_fatura_1=rec.get('total_valor_recebido_fatura1', ''),
                    # Fatura 2
                    nome_factura_2=rec.get('nome_factura2', ''),
                    data_emissao_factura_2=rec.get('data emissao factura 2', ''),
                    valor_s_iva_factura_2=rec.get('valor_s_iva_factura2', ''),
                    valor_iva_factura_2=rec.get('valor_IVA_factura2', ''),
                    valor_total_factura_2=rec.get('valor_total_factura2', ''),
                    total_valor_iva_fatura_2=rec.get('total_valor_iva_fatura2', ''),
                    total_valor_recebido_fatura_2=rec.get('total_valor_recebido_fatura2', ''),
                    # Fatura 3
                    nome_factura_3=rec.get('nome_factura3', ''),
                    data_emissao_factura_3=rec.get('data emissao factura 3', ''),
                    valor_s_iva_factura_3=rec.get('valor_s_iva_factura3', ''),
                    valor_iva_factura_3=rec.get('valor_IVA_factura3', ''),
                    valor_total_factura_3=rec.get('valor_total_factura3', ''),
                    total_valor_iva_fatura_3=rec.get('total_valor_iva_fatura3', ''),
                    total_valor_recebido_fatura_3=rec.get('total_valor_recebido_fatura3', ''),
                    # Fatura 4
                    nome_factura_4=rec.get('nome_factura4', ''),
                    data_emissao_factura_4=rec.get('data emissao factura 4', ''),
                    valor_s_iva_factura_4=rec.get('valor_s_iva_factura4', ''),
                    valor_iva_factura_4=rec.get('valor_IVA_factura4', ''),
                    valor_total_factura_4=rec.get('valor_total_factura4', ''),
                    total_valor_iva_fatura_4=rec.get('total_valor_iva_fatura4', ''),
                    total_valor_recebido_fatura_4=rec.get('total_valor_recebido_fatura4', ''),
                    # Crowds externos
                    crowd1_data=rec.get('crowd1 data', ''),
                    crowd1_quem_foi=rec.get('crowd1 quem foi', ''),
                    crowd1_valor=rec.get('crowd1 valor', ''),
                    crowd2_data=rec.get('crowd2 data', ''),
                    crowd2_quem_foi=rec.get('crowd2 quem foi', ''),
                    crowd2_valor=rec.get('crowd2 valor', ''),
                    crowd3_data=rec.get('crowd3 data', ''),
                    crowd3_quem_foi=rec.get('crowd3 quem foi', ''),
                    crowd3_valor=rec.get('crowd3 valor', ''),
                    totais=totais,
                    dados_raw=rec,
                    data_criacao_original=parse_datetime(rec.get('Creation Date', '')),
                    data_modificacao_original=parse_datetime(rec.get('Modified Date', '')),
                )
                proposta.save()

                # Create DiaFilmagem for each day (1-4) that has data
                for n in range(1, 5):
                    if not has_day_data(rec, n):
                        continue

                    fields = DAY_FIELDS[n]

                    # Per-day totais
                    dia_totais = {}
                    for tmpl in TOTAL_KEYS_DIA_TEMPLATE:
                        key = tmpl.replace('{n}', str(n))
                        val = rec.get(key, '')
                        if val:
                            dia_totais[key] = val

                    DiaFilmagem.objects.create(
                        proposta=proposta,
                        numero_dia=n,
                        data_filmagem=parse_date(rec.get(fields['data_filmagem'], '')),
                        cachet_agenciado=safe_decimal(rec.get(fields['cachet_agenciado'], '')),
                        cachet_em=safe_decimal(rec.get(fields['cachet_em'], '')),
                        cachet_crowd=safe_decimal(rec.get(fields['cachet_crowd'], '')),
                        cachet_crowd_em=safe_decimal(rec.get(fields['cachet_crowd_em'], '')),
                        tipo=rec.get(fields['tipo'], ''),
                        hora_extra=rec.get(fields['hora_extra'], ''),
                        hora_extra_backup=rec.get(fields['hora_extra_backup'], ''),
                        hora_extra_crowd=rec.get(fields['hora_extra_crowd'], ''),
                        num_horas_extra=safe_decimal(rec.get(fields['num_horas_extra'], '')),
                        num_horas_extra_crowd=safe_decimal(rec.get(fields['num_horas_extra_crowd'], '')),
                        valor_hora_extra=rec.get(fields['valor_hora_extra'], ''),
                        valor_hora_extra_em=rec.get(fields['valor_hora_extra_em'], ''),
                        valor_hora_extra_crowd=rec.get(fields['valor_hora_extra_crowd'], ''),
                        valor_hora_extra_crowd_em=rec.get(fields['valor_hora_extra_crowd_em'], ''),
                        cachet_nota=rec.get(fields['cachet_nota'], ''),
                        data_check=rec.get(fields['data_check'], ''),
                        data_check_crowd=rec.get(fields['data_check_crowd'], ''),
                        agenciados_pre_selecao=rec.get(fields['agenciados_pre'], ''),
                        agenciados_escolhidos=rec.get(fields['escolhidos'], ''),
                        agenciados_foi=rec.get(fields['foi'], ''),
                        agenciados_sos=rec.get(fields['sos'], ''),
                        backups=rec.get(fields['backups'], ''),
                        crowds_lista=rec.get(fields['crowds'], ''),
                        sos_nao_agenciados=rec.get(fields['sos_nao_agenc'], ''),
                        totais=dia_totais,
                    )

                count += 1
                if count % 20 == 0:
                    self.stdout.write(f'  {count} importadas...')

        self.stdout.write(self.style.SUCCESS(
            f'\nImportação concluída: {count} propostas importadas, {skipped} ignoradas (sem nome).'
        ))
