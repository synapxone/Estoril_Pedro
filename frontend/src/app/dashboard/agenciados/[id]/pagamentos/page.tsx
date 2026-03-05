'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter, useParams } from 'next/navigation';
import { agenciadosAPI, pagamentosAPI } from '@/lib/api';
import Link from 'next/link';

// ─── Types ───────────────────────────────────────────────────────────────────

interface DiaDetalhe {
  dia_filmagem_id: number;
  data: string | null;
  cachet: number;
  horas_extra: number;
  valor_hora_extra: number;
  total: number;
}

interface PropostaDetalhe {
  id: number | null;
  nome: string;
  dias: DiaDetalhe[];
  total: number;
}

interface Pagamento {
  id: number;
  valor: string;
  data_pagamento: string | null;
  data_rv: string | null;
  nome_rv: string;
  numero_rv: string;
  propostas: { id: number | null; nome: string }[];
}

interface Agenciado {
  id: number;
  nome_completo: string;
  nome_artistico: string;
  email: string;
  propostas_faturadas: { id: number | null; nome: string; datas: string[] }[];
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

const fmtDate = (v: string | null | undefined) => {
  if (!v) return '—';
  try {
    return new Date(v + (v.includes('T') ? '' : 'T00:00:00'))
      .toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' });
  } catch { return v; }
};

const fmtEur = (v: number | string | null | undefined) => {
  if (v === null || v === undefined || v === '') return '—';
  const n = typeof v === 'number' ? v : parseFloat(String(v));
  return isNaN(n) ? String(v) : `${n.toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
};

const today = () => new Date().toISOString().slice(0, 10);

const fmtDatas = (datas: string[]) => {
  if (!datas || datas.length === 0) return '—';
  const sorted = [...datas].sort();
  if (sorted.length === 1) return fmtDate(sorted[0]);
  return `${fmtDate(sorted[0])} … ${fmtDate(sorted[sorted.length - 1])}`;
};

// ─── IndeterminateCheckbox ────────────────────────────────────────────────────

function IndeterminateCheckbox({
  checked, indeterminate, onChange, className = '',
}: {
  checked: boolean;
  indeterminate: boolean;
  onChange: () => void;
  className?: string;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate && !checked;
  }, [indeterminate, checked]);
  return (
    <input
      ref={ref}
      type="checkbox"
      checked={checked}
      onChange={onChange}
      className={`w-4 h-4 accent-emerald-600 flex-shrink-0 ${className}`}
    />
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function AgenciadoPagamentosPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const agenciadoId = Number(params.id);

  const [agenciado, setAgenciado] = useState<Agenciado | null>(null);
  const [propostasPorFaturar, setPropostasPorFaturar] = useState<PropostaDetalhe[]>([]);
  const [pagamentos, setPagamentos] = useState<Pagamento[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  // Expansão de projetos no form
  const [expandedPropostas, setExpandedPropostas] = useState<Set<number>>(new Set());

  // Seleção ao nível do dia
  const [selectedDias, setSelectedDias] = useState<Set<number>>(new Set());

  // Valor RV: calculado vs editado manualmente
  const [valorRv, setValorRv] = useState('');
  const [valorEditado, setValorEditado] = useState(false);
  const calcValor = useCallback(() => {
    let total = 0;
    for (const p of propostasPorFaturar) {
      for (const d of p.dias) {
        if (selectedDias.has(d.dia_filmagem_id)) total += d.total;
      }
    }
    return total;
  }, [selectedDias, propostasPorFaturar]);

  // Recalcular valor quando seleção muda (a não ser que tenha sido editado manualmente)
  useEffect(() => {
    if (!valorEditado) {
      const v = calcValor();
      setValorRv(v > 0 ? v.toFixed(2) : '');
    }
  }, [selectedDias, valorEditado, calcValor]);

  // Form state
  const [numeroRv, setNumeroRv] = useState('');
  const [dataRv, setDataRv] = useState('');
  const [nomeRv, setNomeRv] = useState('');
  const [dataPagamento, setDataPagamento] = useState(today());
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState('');

  const loadAll = useCallback(async () => {
    setLoadingData(true);
    try {
      const [ag, dias, pags] = await Promise.all([
        agenciadosAPI.getById(agenciadoId),
        agenciadosAPI.getDiasPorFaturar(agenciadoId),
        pagamentosAPI.getAll({ user_info: agenciadoId, page_size: 200 }),
      ]);
      setAgenciado(ag);
      setPropostasPorFaturar(dias);
      setPagamentos(pags.results ?? pags);
      setNomeRv(ag.nome_artistico || ag.nome_completo || '');
    } catch {
      router.push(`/dashboard/agenciados/${agenciadoId}`);
    } finally {
      setLoadingData(false);
    }
  }, [agenciadoId, router]);

  useEffect(() => { if (!loading && !user) router.push('/login'); }, [user, loading, router]);
  useEffect(() => { if (user && agenciadoId) loadAll(); }, [user, agenciadoId, loadAll]);

  // ── Helpers de seleção ──────────────────────────────────────────────────────

  const diasDeProposta = (p: PropostaDetalhe) => p.dias.map(d => d.dia_filmagem_id);

  const propostaEstado = (p: PropostaDetalhe): 'none' | 'some' | 'all' => {
    const ids = diasDeProposta(p);
    if (ids.length === 0) return 'none';
    const checked = ids.filter(id => selectedDias.has(id));
    if (checked.length === 0) return 'none';
    if (checked.length === ids.length) return 'all';
    return 'some';
  };

  const toggleProposta = (p: PropostaDetalhe) => {
    const ids = diasDeProposta(p);
    const estado = propostaEstado(p);
    setSelectedDias(prev => {
      const next = new Set(prev);
      if (estado === 'all') {
        ids.forEach(id => next.delete(id));
      } else {
        ids.forEach(id => next.add(id));
      }
      return next;
    });
  };

  const toggleDia = (diaId: number) => {
    setSelectedDias(prev => {
      const next = new Set(prev);
      if (next.has(diaId)) { next.delete(diaId); } else { next.add(diaId); }
      return next;
    });
  };

  const toggleExpand = (pid: number) => {
    setExpandedPropostas(prev => {
      const next = new Set(prev);
      if (next.has(pid)) { next.delete(pid); } else { next.add(pid); }
      return next;
    });
  };

  // ── Submit ──────────────────────────────────────────────────────────────────

  const handleSubmit = async (e: React.SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault();
    setSubmitError('');
    setSubmitSuccess('');
    if (selectedDias.size === 0 && !valorRv) {
      setSubmitError('Seleciona pelo menos um dia ou introduz um valor.');
      return;
    }
    setSubmitting(true);
    try {
      // IDs únicos das propostas cujos dias foram selecionados
      const propostasIds = [
        ...new Set(
          propostasPorFaturar
            .filter(p => p.id && p.dias.some(d => selectedDias.has(d.dia_filmagem_id)))
            .map(p => p.id!)
        ),
      ].join(',');

      await pagamentosAPI.create({
        user_info: agenciadoId,
        valor: valorRv ? parseFloat(valorRv) : null,
        data_pagamento: dataPagamento || null,
        data_rv: dataRv || null,
        nome_rv: nomeRv,
        numero_rv: numeroRv,
        propostas_a_pagar: propostasIds,
      });

      setSubmitSuccess('Pagamento registado com sucesso!');
      setSelectedDias(new Set());
      setExpandedPropostas(new Set());
      setNumeroRv('');
      setDataRv('');
      setValorRv('');
      setValorEditado(false);
      setDataPagamento(today());
      await loadAll();
    } catch {
      setSubmitError('Erro ao registar pagamento. Tenta novamente.');
    } finally {
      setSubmitting(false);
    }
  };

  // ── Render ──────────────────────────────────────────────────────────────────

  if (loading || !user || loadingData) {
    return <div className="min-h-screen flex items-center justify-center">A carregar...</div>;
  }
  if (!agenciado) return null;

  const nomeDisplay = agenciado.nome_artistico || agenciado.nome_completo;
  const propostasFaturadas = agenciado.propostas_faturadas || [];

  const totalSelecionado = calcValor();
  const numDiasSelecionados = selectedDias.size;

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Navbar */}
      <nav className="bg-brand-600 shadow-lg">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center space-x-2 text-sm">
              <Link href="/dashboard"><img src="/logo.jpg" alt="Logo" className="h-10 object-contain" /></Link>
              <span className="text-white/40">/</span>
              <Link href="/dashboard/agenciados" className="text-white/70 hover:text-white">Agenciados</Link>
              <span className="text-white/40">/</span>
              <Link href={`/dashboard/agenciados/${agenciadoId}`} className="text-white/70 hover:text-white truncate max-w-[150px]">{nomeDisplay}</Link>
              <span className="text-white/40">/</span>
              <span className="text-white font-medium">Pagamentos</span>
            </div>
            <Link href={`/dashboard/agenciados/${agenciadoId}`}
              className="bg-white/20 text-white px-4 py-2 rounded-lg hover:bg-white/30 transition text-sm">
              ← Voltar
            </Link>
          </div>
        </div>
      </nav>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">

        {/* Header */}
        <div className="bg-white rounded-xl shadow p-5">
          <h1 className="text-2xl font-bold text-gray-800">💳 Pagamentos — {nomeDisplay}</h1>
          <p className="text-gray-500 text-sm mt-1">{agenciado.email}</p>
        </div>

        {/* ── SECÇÃO 1: Registar Novo Pagamento ───────────────────────── */}
        <div className="bg-white rounded-xl shadow overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 bg-emerald-50">
            <h2 className="text-base font-bold text-emerald-800">Registar Novo Pagamento</h2>
          </div>
          <form onSubmit={handleSubmit} className="p-6 space-y-6">

            {/* ── Projetos a Pagar (2 níveis) ── */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Projetos a Pagar
                <span className="text-gray-400 font-normal ml-1">(seleciona dias para calcular o valor)</span>
              </label>

              {propostasPorFaturar.length === 0 ? (
                <p className="text-sm text-gray-400 italic">Não há projetos por faturar.</p>
              ) : (
                <div className="border border-gray-200 rounded-lg overflow-hidden">
                  {propostasPorFaturar.map((p, pi) => {
                    if (p.id === null) return (
                      <div key={pi} className="flex items-center gap-3 px-4 py-3 border-b border-gray-100 opacity-50 last:border-0">
                        <input type="checkbox" disabled className="w-4 h-4 flex-shrink-0" />
                        <span className="text-sm text-gray-500">{p.nome} — ID não encontrado</span>
                      </div>
                    );

                    const estado = propostaEstado(p);
                    const expanded = expandedPropostas.has(p.id);
                    const totalProposta = p.dias.reduce((s, d) => s + d.total, 0);
                    const totalSelecionadoProposta = p.dias
                      .filter(d => selectedDias.has(d.dia_filmagem_id))
                      .reduce((s, d) => s + d.total, 0);

                    return (
                      <div key={p.id} className={`border-b border-gray-100 last:border-0 ${estado !== 'none' ? 'bg-emerald-50/40' : ''}`}>
                        {/* Linha do Projeto */}
                        <div className="flex items-center gap-3 px-4 py-3">
                          <IndeterminateCheckbox
                            checked={estado === 'all'}
                            indeterminate={estado === 'some'}
                            onChange={() => toggleProposta(p)}
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-gray-800 truncate">{p.nome}</p>
                            {p.dias.length > 0 && (
                              <p className="text-xs text-gray-400 mt-0.5">
                                {p.dias.length} dia{p.dias.length > 1 ? 's' : ''}
                                {' · '}
                                {fmtDate(p.dias[0].data)}
                                {p.dias.length > 1 && ` … ${fmtDate(p.dias[p.dias.length - 1].data)}`}
                              </p>
                            )}
                          </div>
                          <div className="text-right flex-shrink-0 min-w-[90px]">
                            {estado !== 'none' && totalSelecionadoProposta > 0 && (
                              <p className="text-sm font-bold text-emerald-700">{fmtEur(totalSelecionadoProposta)}</p>
                            )}
                            {totalProposta > 0 && (
                              <p className={`text-xs ${estado !== 'none' ? 'text-gray-400' : 'text-gray-500'}`}>
                                {estado !== 'none' ? 'de ' : ''}{fmtEur(totalProposta)}
                              </p>
                            )}
                          </div>
                          {p.dias.length > 0 && (
                            <button
                              type="button"
                              onClick={() => toggleExpand(p.id!)}
                              className="text-gray-400 hover:text-gray-600 transition ml-1 flex-shrink-0"
                              title={expanded ? 'Ocultar dias' : 'Ver dias'}
                            >
                              <svg className={`w-4 h-4 transition-transform ${expanded ? 'rotate-180' : ''}`}
                                fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                              </svg>
                            </button>
                          )}
                        </div>

                        {/* Dias expandidos */}
                        {expanded && p.dias.length > 0 && (
                          <div className="border-t border-gray-100 bg-white">
                            {p.dias.map((d, di) => {
                              const checked = selectedDias.has(d.dia_filmagem_id);
                              return (
                                <label
                                  key={d.dia_filmagem_id}
                                  className={`flex items-center gap-3 pl-10 pr-4 py-2.5 cursor-pointer transition
                                    ${di < p.dias.length - 1 ? 'border-b border-gray-50' : ''}
                                    ${checked ? 'bg-emerald-50' : 'hover:bg-gray-50'}`}
                                >
                                  <input
                                    type="checkbox"
                                    checked={checked}
                                    onChange={() => toggleDia(d.dia_filmagem_id)}
                                    className="w-3.5 h-3.5 accent-emerald-600 flex-shrink-0"
                                  />
                                  <div className="flex-1 min-w-0">
                                    <span className="text-sm text-gray-700">{fmtDate(d.data)}</span>
                                    {d.horas_extra > 0 && (
                                      <span className="text-xs text-gray-400 ml-2">
                                        + {d.horas_extra}h × {fmtEur(d.valor_hora_extra)}
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-right flex-shrink-0 min-w-[80px]">
                                    {d.cachet > 0 && (
                                      <p className="text-xs text-gray-500">cachet: {fmtEur(d.cachet)}</p>
                                    )}
                                    {d.total > 0 && (
                                      <p className={`text-sm font-semibold ${checked ? 'text-emerald-700' : 'text-gray-600'}`}>
                                        {fmtEur(d.total)}
                                      </p>
                                    )}
                                  </div>
                                </label>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Resumo seleção */}
              {numDiasSelecionados > 0 && (
                <div className="mt-2 bg-emerald-50 border border-emerald-200 rounded-lg px-4 py-2.5 flex items-center justify-between">
                  <span className="text-sm text-emerald-700">
                    {numDiasSelecionados} dia{numDiasSelecionados > 1 ? 's' : ''} selecionado{numDiasSelecionados > 1 ? 's' : ''}
                  </span>
                  <span className="font-bold text-emerald-800">{fmtEur(totalSelecionado)}</span>
                </div>
              )}
            </div>

            {/* ── Campos RV ── */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

              {/* Valor RV */}
              <div>
                <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">
                  Valor RV (€)
                  {valorEditado && (
                    <span className="ml-2 normal-case text-orange-500 font-normal">editado</span>
                  )}
                </label>
                <div className="flex gap-2">
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    value={valorRv}
                    onChange={e => { setValorRv(e.target.value); setValorEditado(true); }}
                    placeholder="Calculado automaticamente"
                    className={`flex-1 border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500
                      ${valorEditado ? 'border-orange-300 bg-orange-50' : 'border-gray-300'}`}
                  />
                  {valorEditado && (
                    <button
                      type="button"
                      title="Repor valor calculado"
                      onClick={() => { setValorEditado(false); setValorRv(calcValor() > 0 ? calcValor().toFixed(2) : ''); }}
                      className="px-3 py-2 border border-gray-300 rounded-lg text-gray-500 hover:text-gray-700 hover:border-gray-400 transition text-sm"
                    >
                      ↺
                    </button>
                  )}
                </div>
                {!valorEditado && (
                  <p className="text-xs text-gray-400 mt-1">Calculado a partir dos dias selecionados. Editável.</p>
                )}
              </div>

              {/* Número RV */}
              <div>
                <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">
                  Número RV
                </label>
                <input
                  type="text"
                  value={numeroRv}
                  onChange={e => setNumeroRv(e.target.value)}
                  placeholder="Ex: RV-2024-001"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Data RV */}
              <div>
                <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">
                  Data RV
                </label>
                <input
                  type="date"
                  value={dataRv}
                  onChange={e => setDataRv(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Nome RV */}
              <div>
                <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">
                  Nome RV
                </label>
                <input
                  type="text"
                  value={nomeRv}
                  onChange={e => setNomeRv(e.target.value)}
                  placeholder="Nome de quem emite o RV"
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              {/* Data Pagamento */}
              <div>
                <label className="block text-xs font-medium text-gray-500 uppercase tracking-wide mb-1">
                  Data Pagamento
                </label>
                <input
                  type="date"
                  value={dataPagamento}
                  onChange={e => setDataPagamento(e.target.value)}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>
            </div>

            {submitError && (
              <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 text-sm text-red-700">{submitError}</div>
            )}
            {submitSuccess && (
              <div className="bg-green-50 border border-green-200 rounded-lg px-4 py-3 text-sm text-green-700">{submitSuccess}</div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={submitting}
                className="px-6 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 transition disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {submitting ? 'A registar...' : '💳 Registar Pagamento'}
              </button>
            </div>
          </form>
        </div>

        {/* ── SECÇÃO 2: Projetos Por Faturar (resumo) ─────────────────── */}
        <div className="bg-white rounded-xl shadow overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="text-base font-bold text-gray-800">
              Projetos Por Faturar
              <span className="ml-2 text-sm font-normal text-orange-600">({propostasPorFaturar.length})</span>
            </h2>
          </div>
          <div className="p-6">
            {propostasPorFaturar.length === 0 ? (
              <p className="text-sm text-gray-400 italic text-center py-4">Todos os projetos estão faturados.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-gray-400 border-b border-gray-100">
                      <th className="pb-2 pr-4 font-medium">Projeto</th>
                      <th className="pb-2 pr-4 font-medium">Dias</th>
                      <th className="pb-2 font-medium text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {propostasPorFaturar.map((p, i) => (
                      <tr key={p.id ?? i} className="hover:bg-gray-50">
                        <td className="py-2.5 pr-4">
                          {p.id ? (
                            <Link href={`/dashboard/propostas/${p.id}`} className="text-brand-600 hover:text-brand-800 font-medium">
                              {p.nome}
                            </Link>
                          ) : (
                            <span className="text-gray-600 font-medium">{p.nome}</span>
                          )}
                        </td>
                        <td className="py-2.5 pr-4 text-gray-500 text-xs">
                          {p.dias.length > 0
                            ? `${fmtDate(p.dias[0].data)}${p.dias.length > 1 ? ` … ${fmtDate(p.dias[p.dias.length - 1].data)}` : ''}`
                            : '—'}
                        </td>
                        <td className="py-2.5 text-right font-medium text-orange-600">
                          {p.total > 0 ? fmtEur(p.total) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  {propostasPorFaturar.length > 0 && (
                    <tfoot>
                      <tr className="border-t-2 border-gray-200">
                        <td colSpan={2} className="pt-3 text-xs font-semibold text-gray-500 uppercase">Total</td>
                        <td className="pt-3 text-right font-bold text-orange-700">
                          {fmtEur(propostasPorFaturar.reduce((s, p) => s + p.total, 0))}
                        </td>
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            )}
          </div>
        </div>

        {/* ── SECÇÃO 3: Histórico de Pagamentos ───────────────────────── */}
        <div className="bg-white rounded-xl shadow overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100">
            <h2 className="text-base font-bold text-gray-800">
              Histórico de Pagamentos
              <span className="ml-2 text-sm font-normal text-gray-400">({pagamentos.length})</span>
            </h2>
          </div>
          <div className="p-6">
            {pagamentos.length === 0 ? (
              <p className="text-sm text-gray-400 italic text-center py-4">Sem pagamentos registados.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-gray-400 border-b border-gray-100">
                      <th className="pb-2 pr-4 font-medium">Data Pag.</th>
                      <th className="pb-2 pr-4 font-medium">Nº RV</th>
                      <th className="pb-2 pr-4 font-medium">Data RV</th>
                      <th className="pb-2 pr-4 font-medium">Nome RV</th>
                      <th className="pb-2 pr-4 font-medium">Projetos</th>
                      <th className="pb-2 font-medium text-right">Valor</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-50">
                    {pagamentos.map(pag => (
                      <tr key={pag.id} className="hover:bg-gray-50">
                        <td className="py-2.5 pr-4 text-gray-700">{fmtDate(pag.data_pagamento)}</td>
                        <td className="py-2.5 pr-4 text-gray-600">{pag.numero_rv || '—'}</td>
                        <td className="py-2.5 pr-4 text-gray-600">{fmtDate(pag.data_rv)}</td>
                        <td className="py-2.5 pr-4 text-gray-700">{pag.nome_rv || '—'}</td>
                        <td className="py-2.5 pr-4">
                          {pag.propostas?.length > 0 ? (
                            <div className="flex flex-wrap gap-1">
                              {pag.propostas.map((pr, i) => (
                                pr.id ? (
                                  <Link key={i} href={`/dashboard/propostas/${pr.id}`}
                                    className="text-xs text-brand-600 hover:underline">{pr.nome}</Link>
                                ) : (
                                  <span key={i} className="text-xs text-gray-400">{pr.nome}</span>
                                )
                              ))}
                            </div>
                          ) : '—'}
                        </td>
                        <td className="py-2.5 text-right font-semibold text-emerald-700">
                          {fmtEur(pag.valor)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t-2 border-gray-200">
                      <td colSpan={5} className="pt-3 text-xs font-semibold text-gray-500 uppercase">Total Pago</td>
                      <td className="pt-3 text-right font-bold text-emerald-800">
                        {fmtEur(pagamentos.reduce((s, p) => s + parseFloat(p.valor || '0'), 0))}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </div>
        </div>

        {/* ── SECÇÃO 4: Projetos Faturados ─────────────────────────────── */}
        {propostasFaturadas.length > 0 && (
          <div className="bg-white rounded-xl shadow overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100">
              <h2 className="text-base font-bold text-gray-800">
                Projetos Faturados
                <span className="ml-2 text-sm font-normal text-green-600">({propostasFaturadas.length})</span>
              </h2>
            </div>
            <div className="p-6 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-gray-400 border-b border-gray-100">
                    <th className="pb-2 pr-4 font-medium">Projeto</th>
                    <th className="pb-2 font-medium">Datas de Filmagem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {propostasFaturadas.map((p, i) => (
                    <tr key={p.id ?? i} className="hover:bg-gray-50">
                      <td className="py-2.5 pr-4">
                        {p.id ? (
                          <Link href={`/dashboard/propostas/${p.id}`} className="text-brand-600 hover:text-brand-800 font-medium">
                            {p.nome}
                          </Link>
                        ) : (
                          <span className="text-gray-600 font-medium">{p.nome}</span>
                        )}
                      </td>
                      <td className="py-2.5 text-gray-500 text-xs">{fmtDatas(p.datas)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
