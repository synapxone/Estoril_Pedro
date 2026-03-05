"""
Signals for talents app.

Maintains denormalized propostas_participadas, propostas_por_faturar,
and propostas_faturadas on UserInfo whenever AgenciadoDia, DiaFilmagem,
or PagamentoEfetuado records change.
"""
import logging

from django.db.models.signals import pre_save, post_save, post_delete
from django.dispatch import receiver

from .models import UserInfo, PagamentoEfetuado

logger = logging.getLogger(__name__)


def _parse_email_list(text):
    """Parse comma-separated email string into a set of lowercase emails."""
    if not text:
        return set()
    return {e.strip().lower() for e in text.split(',') if e.strip()}


def _recompute_propostas(user_info_id):
    """
    Recompute the three proposal lists for a given UserInfo.

    Checks TWO sources:
    1. AgenciadoDia records with foi_filmagem=True (new system)
    2. DiaFilmagem.agenciados_foi legacy text fields (editor flow)

    propostas_participadas: all proposals where user attended
    propostas_faturadas: subset that appear in any PagamentoEfetuado.propostas_a_pagar
    propostas_por_faturar: participadas - faturadas
    """
    from proposals.models import AgenciadoDia, DiaFilmagem, PropostaFig

    # Get user email for legacy field matching
    user = UserInfo.objects.filter(pk=user_info_id).values('email').first()
    if not user:
        return
    user_email = (user['email'] or '').strip().lower()

    proposta_map = {}  # proposta.id -> entry dict

    # ── Source 1: AgenciadoDia records (new system) ──────────────────────────
    participacoes = (
        AgenciadoDia.objects
        .filter(user_info_id=user_info_id, foi_filmagem=True)
        .select_related('dia_filmagem__proposta')
        .exclude(dia_filmagem__proposta__isnull=True)
        .order_by('dia_filmagem__data_filmagem')
    )

    for ag_dia in participacoes:
        dia = ag_dia.dia_filmagem
        proposta = dia.proposta
        if proposta.id not in proposta_map:
            proposta_map[proposta.id] = {
                'id': proposta.id,
                'nome': proposta.nome,
                'datas': [],
            }
        if dia.data_filmagem:
            date_str = dia.data_filmagem.isoformat()
            if date_str not in proposta_map[proposta.id]['datas']:
                proposta_map[proposta.id]['datas'].append(date_str)

    # ── Source 2: Legacy text fields (agenciados_foi) ────────────────────────
    if user_email:
        legacy_dias = (
            DiaFilmagem.objects
            .filter(agenciados_foi__icontains=user_email)
            .select_related('proposta')
            .exclude(proposta__isnull=True)
        )

        for dia in legacy_dias:
            emails_in_list = _parse_email_list(dia.agenciados_foi)
            if user_email in emails_in_list:
                proposta = dia.proposta
                if proposta.id not in proposta_map:
                    proposta_map[proposta.id] = {
                        'id': proposta.id,
                        'nome': proposta.nome,
                        'datas': [],
                    }
                if dia.data_filmagem:
                    date_str = dia.data_filmagem.isoformat()
                    if date_str not in proposta_map[proposta.id]['datas']:
                        proposta_map[proposta.id]['datas'].append(date_str)

    propostas_participadas = list(proposta_map.values())

    # ── Determine paid proposals via PagamentoEfetuado ───────────────────────
    pagamentos = PagamentoEfetuado.objects.filter(
        user_info_id=user_info_id
    ).exclude(propostas_a_pagar='')

    paid_info = {}  # proposta_id -> {'valor_pago': float, 'data_pagamento': str}
    bubble_ids_to_resolve = set()
    pag_raw_map = []  # [(pag, [raw_ids])]
    for pag in pagamentos:
        raw_ids = []
        for raw_id in pag.propostas_a_pagar.split(','):
            raw_id = raw_id.strip()
            if raw_id:
                raw_ids.append(raw_id)
                try:
                    int(raw_id)
                except ValueError:
                    bubble_ids_to_resolve.add(raw_id)
        pag_raw_map.append((pag, raw_ids))

    bubble_to_django = {}
    if bubble_ids_to_resolve:
        bubble_to_django = dict(
            PropostaFig.objects.filter(
                unique_id_bubble__in=bubble_ids_to_resolve
            ).values_list('unique_id_bubble', 'id')
        )

    for pag, raw_ids in pag_raw_map:
        for raw_id in raw_ids:
            try:
                proposta_id = int(raw_id)
            except ValueError:
                proposta_id = bubble_to_django.get(raw_id)
            if proposta_id is None:
                continue
            existing = paid_info.get(proposta_id)
            pag_date_iso = pag.data_pagamento.isoformat() if pag.data_pagamento else None
            if existing is None or (pag_date_iso and (
                existing['data_pagamento'] is None or
                pag_date_iso > existing['data_pagamento']
            )):
                paid_info[proposta_id] = {
                    'valor_pago': float(pag.valor) if pag.valor is not None else None,
                    'data_pagamento': pag_date_iso,
                }

    # Preserve email_financeiro_enviado from existing por_faturar entries
    existing_por_faturar = (
        UserInfo.objects.filter(pk=user_info_id)
        .values_list('propostas_por_faturar', flat=True)
        .first()
    ) or []
    email_fin_map = {}
    for entry in existing_por_faturar:
        if entry.get('email_financeiro_enviado') and entry.get('id'):
            email_fin_map[entry['id']] = entry['email_financeiro_enviado']

    # Split participadas into faturadas / por_faturar
    propostas_faturadas = []
    propostas_por_faturar = []
    for p in propostas_participadas:
        if p['id'] in paid_info:
            entry = dict(p)
            entry['valor_pago'] = paid_info[p['id']]['valor_pago']
            entry['data_pagamento'] = paid_info[p['id']]['data_pagamento']
            propostas_faturadas.append(entry)
        else:
            if p['id'] in email_fin_map:
                p['email_financeiro_enviado'] = email_fin_map[p['id']]
            propostas_por_faturar.append(p)

    # Update without triggering other signals (use .update() on queryset)
    UserInfo.objects.filter(pk=user_info_id).update(
        propostas_participadas=propostas_participadas,
        propostas_faturadas=propostas_faturadas,
        propostas_por_faturar=propostas_por_faturar,
    )


# ── AgenciadoDia signals ────────────────────────────────────────────────────

@receiver(post_save, sender='proposals.AgenciadoDia')
def on_agenciado_dia_save(sender, instance, **kwargs):
    _recompute_propostas(instance.user_info_id)


@receiver(post_delete, sender='proposals.AgenciadoDia')
def on_agenciado_dia_delete(sender, instance, **kwargs):
    _recompute_propostas(instance.user_info_id)


# ── DiaFilmagem signals (legacy text fields) ────────────────────────────────

@receiver(pre_save, sender='proposals.DiaFilmagem')
def cache_old_agenciados_foi(sender, instance, **kwargs):
    """Cache old agenciados_foi before save so we can diff on post_save."""
    if instance.pk:
        from proposals.models import DiaFilmagem
        try:
            old = DiaFilmagem.objects.filter(pk=instance.pk).values_list(
                'agenciados_foi', flat=True
            ).first()
            instance._old_agenciados_foi = old or ''
        except Exception:
            instance._old_agenciados_foi = ''
    else:
        instance._old_agenciados_foi = ''


@receiver(post_save, sender='proposals.DiaFilmagem')
def on_dia_filmagem_save(sender, instance, **kwargs):
    """Recompute proposal lists for all agenciados affected by agenciados_foi changes."""
    old_emails = _parse_email_list(getattr(instance, '_old_agenciados_foi', ''))
    new_emails = _parse_email_list(instance.agenciados_foi)

    # Union of old and new — covers both additions and removals
    all_emails = old_emails | new_emails
    if not all_emails:
        return

    user_ids = list(
        UserInfo.objects.filter(
            email__in=all_emails
        ).values_list('id', flat=True)
    )
    for uid in user_ids:
        _recompute_propostas(uid)


@receiver(post_delete, sender='proposals.DiaFilmagem')
def on_dia_filmagem_delete(sender, instance, **kwargs):
    """Recompute for all agenciados that were in this day's agenciados_foi."""
    emails = _parse_email_list(instance.agenciados_foi)
    if not emails:
        return
    user_ids = list(
        UserInfo.objects.filter(email__in=emails).values_list('id', flat=True)
    )
    for uid in user_ids:
        _recompute_propostas(uid)


# ── PagamentoEfetuado signals ───────────────────────────────────────────────

@receiver(post_save, sender=PagamentoEfetuado)
def on_pagamento_save(sender, instance, **kwargs):
    if instance.user_info_id:
        _recompute_propostas(instance.user_info_id)


@receiver(post_delete, sender=PagamentoEfetuado)
def on_pagamento_delete(sender, instance, **kwargs):
    if instance.user_info_id:
        _recompute_propostas(instance.user_info_id)
