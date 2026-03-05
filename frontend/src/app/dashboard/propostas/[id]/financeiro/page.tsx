'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';
import { usePermissions } from '@/hooks/usePermissions';
import { propostasAPI, faturasClienteAPI } from '@/lib/api';
import Link from 'next/link';

// ─── Types ────────────────────────────────────────────────────────────────────

interface AgenciadoFinanceiro {
  user_info_id: number;
  nome: string;
  cachet_out: number;
  cachet_em: number;
  lucro: number;
  foi_filmagem: boolean;
  foi_pago: boolean;
  data_pagamento: string | null;
  id_pagamento: number | null;
}

interface CrowdFinanceiro {
  user_info_id: number;
  nome: string;
  cachet_out: number;
  cachet_em: number;
  lucro: number;
}

interface HoraExtraFinanceiro {
  user_info_id: number;
  nome: string;
  numero_horas: number;
  valor_hora_out: number;
  valor_hora_em: number;
  total_out: number;
  total_em: number;
  lucro: number;
}

interface DiaFinanceiro {
  id: number;
  numero_dia: number;
  data_filmagem: string | null;
  tipo: string;
  agenciados: AgenciadoFinanceiro[];
  crowds: CrowdFinanceiro[];
  horas_extra_agenciados: HoraExtraFinanceiro[];
  horas_extra_crowds: HoraExtraFinanceiro[];
}

interface Totais {
  total_out: number;
  total_em: number;
  lucro: number;
}

interface FaturaClienteData {
  id: number;
  numero_fatura: string;
  data_emissao: string;
  valor_sem_iva: number;
  taxa_iva: number;
  valor_iva: number;
  valor_total: number;
}

interface TotaisFaturas {
  total_sem_iva: number;
  total_iva: number;
  total_com_iva: number;
}

interface FinanceiroData {
  proposta: {
    id: number;
    nome: string;
    produtora: string;
    estado: string;
    data_criacao: string;
  };
  dias: DiaFinanceiro[];
  totais_agenciados: Totais;
  totais_crowds: Totais;
  totais_horas_extra_agenciados: Totais;
  totais_horas_extra_crowds: Totais;
  totais_gerais: Totais;
  faturas_cliente: FaturaClienteData[];
  totais_faturas_cliente: TotaisFaturas;
  tem_agenciados: boolean;
  tem_crowds: boolean;
  tem_horas_extra_agenciados: boolean;
  tem_horas_extra_crowds: boolean;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

function eur(val: number): string {
  return val.toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
}

function fmtDate(d: string | null): string {
  if (!d) return '—';
  try {
    return new Date(d + 'T00:00:00').toLocaleDateString('pt-PT', {
      day: '2-digit', month: 'long', year: 'numeric',
    });
  } catch { return d; }
}

const ESTADO_LABELS: Record<string, string> = {
  aguardar_inf: 'Aguardar INF', aguardar_selecao: 'Aguardar Seleção',
  em_producao: 'Em Produção', faturado: 'Faturado',
  fecho_enviado: 'Fecho Enviado', filmagem_concluida: 'Filmagem Concluída',
  pago_concluido: 'Pago / Concluído', sem_selecionados: 'Sem Selecionados',
};

// ─── Sub-components ───────────────────────────────────────────────────────────

function TotaisRow({ label, totais, accent = false }: { label: string; totais: Totais; accent?: boolean }) {
  const lucroPositivo = totais.lucro >= 0;
  return (
    <tr className={accent ? 'bg-gray-50 font-semibold' : ''}>
      <td className={`py-2 px-4 text-sm ${accent ? 'text-gray-800' : 'text-gray-600'}`}>{label}</td>
      <td className="py-2 px-4 text-sm text-right text-red-700">{eur(totais.total_out)}</td>
      <td className="py-2 px-4 text-sm text-right text-blue-700">{eur(totais.total_em)}</td>
      <td className={`py-2 px-4 text-sm text-right font-semibold ${lucroPositivo ? 'text-emerald-700' : 'text-red-600'}`}>
        {lucroPositivo ? '+' : ''}{eur(totais.lucro)}
      </td>
    </tr>
  );
}

function SectionHeader({ title, count }: { title: string; count?: number }) {
  return (
    <div className="flex items-center gap-3 mb-4">
      <h2 className="text-base font-bold text-gray-800">{title}</h2>
      {count !== undefined && (
        <span className="text-xs bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">{count}</span>
      )}
    </div>
  );
}

function TotaisBar({ totais }: { totais: Totais }) {
  const lucroPositivo = totais.lucro >= 0;
  return (
    <div className="flex gap-3 mt-4 pt-3 border-t border-gray-100">
      <div className="flex-1 text-center">
        <p className="text-[11px] text-gray-400 uppercase tracking-wide mb-0.5">Total OUT</p>
        <p className="text-sm font-bold text-red-700">{eur(totais.total_out)}</p>
      </div>
      <div className="flex-1 text-center border-x border-gray-100">
        <p className="text-[11px] text-gray-400 uppercase tracking-wide mb-0.5">Total EM</p>
        <p className="text-sm font-bold text-blue-700">{eur(totais.total_em)}</p>
      </div>
      <div className="flex-1 text-center">
        <p className="text-[11px] text-gray-400 uppercase tracking-wide mb-0.5">Lucro</p>
        <p className={`text-sm font-bold ${lucroPositivo ? 'text-emerald-700' : 'text-red-600'}`}>
          {lucroPositivo ? '+' : ''}{eur(totais.lucro)}
        </p>
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function FinanceiroPage() {
  const { user, loading } = useAuth();
  const { isAdmin } = usePermissions();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [data, setData] = useState<FinanceiroData | null>(null);
  const [loadingData, setLoadingData] = useState(true);
  const [error, setError] = useState('');

  // Faturas state
  const [showFaturaForm, setShowFaturaForm] = useState(false);
  const [editingFatura, setEditingFatura] = useState<FaturaClienteData | null>(null);
  const [faturaForm, setFaturaForm] = useState({ numero_fatura: '', data_emissao: '', valor_sem_iva: '', taxa_iva: '23' });
  const [faturaLoading, setFaturaLoading] = useState(false);
  const [faturaError, setFaturaError] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState<number | null>(null);

  const loadData = useCallback(() => {
    if (user && id) {
      propostasAPI.financeiro(id)
        .then(setData)
        .catch(() => setError('Erro ao carregar dados financeiros.'))
        .finally(() => setLoadingData(false));
    }
  }, [user, id]);

  useEffect(() => { if (!loading && !user) router.push('/login'); }, [user, loading, router]);
  useEffect(() => { loadData(); }, [loadData]);

  // Fatura form helpers
  const resetFaturaForm = () => {
    setFaturaForm({ numero_fatura: '', data_emissao: '', valor_sem_iva: '', taxa_iva: '23' });
    setEditingFatura(null);
    setShowFaturaForm(false);
    setFaturaError('');
  };

  const openEditFatura = (f: FaturaClienteData) => {
    setEditingFatura(f);
    setFaturaForm({
      numero_fatura: f.numero_fatura,
      data_emissao: f.data_emissao,
      valor_sem_iva: String(f.valor_sem_iva),
      taxa_iva: String(f.taxa_iva),
    });
    setShowFaturaForm(true);
    setFaturaError('');
  };

  const handleSaveFatura = async () => {
    if (!faturaForm.numero_fatura || !faturaForm.data_emissao || !faturaForm.valor_sem_iva) {
      setFaturaError('Preenche todos os campos obrigatórios.');
      return;
    }
    setFaturaLoading(true);
    setFaturaError('');
    try {
      const payload = {
        proposta: Number(id),
        numero_fatura: faturaForm.numero_fatura,
        data_emissao: faturaForm.data_emissao,
        valor_sem_iva: faturaForm.valor_sem_iva,
        taxa_iva: Number(faturaForm.taxa_iva),
      };
      if (editingFatura) {
        await faturasClienteAPI.update(editingFatura.id, payload);
      } else {
        await faturasClienteAPI.create(payload);
      }
      resetFaturaForm();
      loadData();
    } catch {
      setFaturaError('Erro ao guardar fatura.');
    } finally {
      setFaturaLoading(false);
    }
  };

  const handleDeleteFatura = async (faturaId: number) => {
    setFaturaLoading(true);
    try {
      await faturasClienteAPI.delete(faturaId);
      setDeleteConfirm(null);
      loadData();
    } catch {
      setFaturaError('Erro ao eliminar fatura.');
    } finally {
      setFaturaLoading(false);
    }
  };

  // Preview IVA calculation
  const previewValorSemIva = parseFloat(faturaForm.valor_sem_iva) || 0;
  const previewTaxaIva = Number(faturaForm.taxa_iva);
  const previewIva = previewValorSemIva * previewTaxaIva / 100;
  const previewTotal = previewValorSemIva + previewIva;

  if (loading || !user) return <div className="min-h-screen flex items-center justify-center">A carregar...</div>;
  if (loadingData) return <div className="min-h-screen flex items-center justify-center text-gray-500">A calcular financeiro...</div>;
  if (error || !data) return <div className="min-h-screen flex items-center justify-center text-red-500">{error || 'Erro desconhecido'}</div>;

  const { proposta, dias, totais_agenciados, totais_crowds, totais_horas_extra_agenciados, totais_horas_extra_crowds, totais_gerais, faturas_cliente, totais_faturas_cliente, tem_agenciados, tem_crowds, tem_horas_extra_agenciados, tem_horas_extra_crowds } = data;

  const temFaturas = faturas_cliente && faturas_cliente.length > 0;
  const lucroGeral = totais_gerais.lucro >= 0;

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Navbar */}
      <nav className="bg-brand-600 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center space-x-2 text-sm">
              <Link href="/dashboard"><img src="/logo.jpg" alt="Logo" className="h-10 object-contain" /></Link>
              <span className="text-white/40">/</span>
              <Link href="/dashboard/propostas" className="text-white/70 hover:text-white">Propostas</Link>
              <span className="text-white/40">/</span>
              <Link href={`/dashboard/propostas/${id}`} className="text-white/70 hover:text-white truncate max-w-[200px]">
                {proposta.nome}
              </Link>
              <span className="text-white/40">/</span>
              <span className="text-white font-medium">Financeiro</span>
            </div>
            <div className="flex items-center gap-3">
              <Link href={`/dashboard/propostas/${id}`}
                className="text-white/80 hover:text-white text-sm transition">
                Ver proposta
              </Link>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">

        {/* ── Cabeçalho ───────────────────────────────────────────────── */}
        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{proposta.nome}</h1>
              {proposta.produtora && (
                <p className="text-gray-500 mt-0.5">{proposta.produtora}</p>
              )}
              <div className="flex flex-wrap items-center gap-3 mt-3">
                <span className="text-xs text-gray-400">
                  {dias.length} {dias.length === 1 ? 'dia de filmagem' : 'dias de filmagem'}
                </span>
                <span className="text-xs text-gray-300">·</span>
                <span className="text-xs text-gray-400">
                  {ESTADO_LABELS[proposta.estado] ?? proposta.estado}
                </span>
                {proposta.data_criacao && (
                  <>
                    <span className="text-xs text-gray-300">·</span>
                    <span className="text-xs text-gray-400">Criado em {fmtDate(proposta.data_criacao)}</span>
                  </>
                )}
              </div>
            </div>

            {/* Resumo rápido */}
            <div className={`flex gap-4 rounded-xl px-6 py-4 border-2 ${lucroGeral ? 'border-emerald-200 bg-emerald-50' : 'border-red-200 bg-red-50'}`}>
              <div className="text-center">
                <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">Total OUT</p>
                <p className="text-lg font-bold text-red-700 mt-0.5">{eur(totais_gerais.total_out)}</p>
              </div>
              <div className="border-x border-gray-200 px-4 text-center">
                <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">Total EM</p>
                <p className="text-lg font-bold text-blue-700 mt-0.5">{eur(totais_gerais.total_em)}</p>
              </div>
              <div className="text-center">
                <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">Lucro</p>
                <p className={`text-lg font-bold mt-0.5 ${lucroGeral ? 'text-emerald-700' : 'text-red-600'}`}>
                  {lucroGeral ? '+' : ''}{eur(totais_gerais.lucro)}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* ── Secção: Faturas do Cliente ────────────────────────────────── */}
        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex items-center justify-between mb-4">
            <SectionHeader title="Faturas do Cliente" count={faturas_cliente?.length || 0} />
            {isAdmin && !showFaturaForm && (
              <button
                onClick={() => { resetFaturaForm(); setShowFaturaForm(true); }}
                className="text-sm bg-blue-600 text-white px-4 py-1.5 rounded-lg hover:bg-blue-700 transition font-medium"
              >
                + Adicionar Fatura
              </button>
            )}
          </div>

          {/* Formulário de criação/edição */}
          {showFaturaForm && (
            <div className="mb-5 p-4 bg-blue-50 border border-blue-200 rounded-lg">
              <h3 className="text-sm font-semibold text-gray-700 mb-3">
                {editingFatura ? 'Editar Fatura' : 'Nova Fatura'}
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Nº Fatura *</label>
                  <input
                    type="text"
                    placeholder="FA_A2026_001"
                    value={faturaForm.numero_fatura}
                    onChange={e => setFaturaForm(p => ({ ...p, numero_fatura: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Data Emissão *</label>
                  <input
                    type="date"
                    value={faturaForm.data_emissao}
                    onChange={e => setFaturaForm(p => ({ ...p, data_emissao: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Valor s/ IVA *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="0.00"
                    value={faturaForm.valor_sem_iva}
                    onChange={e => setFaturaForm(p => ({ ...p, valor_sem_iva: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                </div>
                <div>
                  <label className="text-xs text-gray-500 block mb-1">Taxa IVA</label>
                  <select
                    value={faturaForm.taxa_iva}
                    onChange={e => setFaturaForm(p => ({ ...p, taxa_iva: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="23">23%</option>
                    <option value="0">0%</option>
                  </select>
                </div>
              </div>

              {/* Preview */}
              {previewValorSemIva > 0 && (
                <div className="flex gap-4 mt-3 text-xs text-gray-500">
                  <span>IVA: <strong className="text-gray-700">{eur(previewIva)}</strong></span>
                  <span>Total: <strong className="text-blue-700">{eur(previewTotal)}</strong></span>
                </div>
              )}

              {faturaError && <p className="text-red-500 text-xs mt-2">{faturaError}</p>}

              <div className="flex gap-2 mt-3">
                <button
                  onClick={handleSaveFatura}
                  disabled={faturaLoading}
                  className="text-sm bg-blue-600 text-white px-4 py-1.5 rounded-lg hover:bg-blue-700 transition font-medium disabled:opacity-50"
                >
                  {faturaLoading ? 'A guardar...' : (editingFatura ? 'Guardar' : 'Criar Fatura')}
                </button>
                <button
                  onClick={resetFaturaForm}
                  className="text-sm text-gray-500 px-4 py-1.5 rounded-lg hover:bg-gray-100 transition"
                >
                  Cancelar
                </button>
              </div>
            </div>
          )}

          {/* Tabela de faturas */}
          {temFaturas ? (
            <div className="overflow-x-auto rounded-lg border border-gray-100">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-blue-50 border-b border-blue-100">
                    <th className="text-left px-4 py-2 text-xs font-medium text-gray-500">Nº Fatura</th>
                    <th className="text-left px-4 py-2 text-xs font-medium text-gray-500">Data Emissão</th>
                    <th className="text-right px-4 py-2 text-xs font-medium text-gray-500">Valor s/ IVA</th>
                    <th className="text-center px-4 py-2 text-xs font-medium text-gray-500">Taxa IVA</th>
                    <th className="text-right px-4 py-2 text-xs font-medium text-gray-500">Valor IVA</th>
                    <th className="text-right px-4 py-2 text-xs font-medium text-gray-500">Total</th>
                    {isAdmin && <th className="text-center px-4 py-2 text-xs font-medium text-gray-500">Ações</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {faturas_cliente.map(f => (
                    <tr key={f.id} className="hover:bg-gray-50/50">
                      <td className="px-4 py-2 text-gray-800 font-medium">{f.numero_fatura}</td>
                      <td className="px-4 py-2 text-gray-600">{fmtDate(f.data_emissao)}</td>
                      <td className="px-4 py-2 text-right text-gray-700">{eur(f.valor_sem_iva)}</td>
                      <td className="px-4 py-2 text-center text-gray-500">{f.taxa_iva}%</td>
                      <td className="px-4 py-2 text-right text-gray-600">{eur(f.valor_iva)}</td>
                      <td className="px-4 py-2 text-right font-semibold text-blue-700">{eur(f.valor_total)}</td>
                      {isAdmin && (
                        <td className="px-4 py-2 text-center">
                          {deleteConfirm === f.id ? (
                            <span className="inline-flex gap-1">
                              <button
                                onClick={() => handleDeleteFatura(f.id)}
                                disabled={faturaLoading}
                                className="text-xs text-red-600 font-semibold hover:text-red-800"
                              >
                                Confirmar
                              </button>
                              <button
                                onClick={() => setDeleteConfirm(null)}
                                className="text-xs text-gray-400 hover:text-gray-600"
                              >
                                Cancelar
                              </button>
                            </span>
                          ) : (
                            <span className="inline-flex gap-2">
                              <button
                                onClick={() => openEditFatura(f)}
                                className="text-xs text-blue-600 hover:text-blue-800"
                              >
                                Editar
                              </button>
                              <button
                                onClick={() => setDeleteConfirm(f.id)}
                                className="text-xs text-red-500 hover:text-red-700"
                              >
                                Eliminar
                              </button>
                            </span>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
                <tfoot className="border-t-2 border-blue-200">
                  <tr className="bg-blue-50/80">
                    <td className="px-4 py-2 text-xs font-semibold text-gray-600" colSpan={2}>Totais</td>
                    <td className="px-4 py-2 text-right text-xs font-bold text-gray-700">{eur(totais_faturas_cliente.total_sem_iva)}</td>
                    <td></td>
                    <td className="px-4 py-2 text-right text-xs font-bold text-gray-600">{eur(totais_faturas_cliente.total_iva)}</td>
                    <td className="px-4 py-2 text-right text-xs font-bold text-blue-700">{eur(totais_faturas_cliente.total_com_iva)}</td>
                    {isAdmin && <td></td>}
                  </tr>
                </tfoot>
              </table>
            </div>
          ) : (
            !showFaturaForm && (
              <p className="text-gray-400 text-sm text-center py-4">Nenhuma fatura registada.</p>
            )
          )}

          {/* Destaque total faturas */}
          {temFaturas && (
            <div className="flex gap-3 mt-4 pt-3 border-t border-gray-100">
              <div className="flex-1 text-center">
                <p className="text-[11px] text-gray-400 uppercase tracking-wide mb-0.5">Total s/ IVA</p>
                <p className="text-sm font-bold text-gray-700">{eur(totais_faturas_cliente.total_sem_iva)}</p>
              </div>
              <div className="flex-1 text-center border-x border-gray-100">
                <p className="text-[11px] text-gray-400 uppercase tracking-wide mb-0.5">Total IVA</p>
                <p className="text-sm font-bold text-gray-600">{eur(totais_faturas_cliente.total_iva)}</p>
              </div>
              <div className="flex-1 text-center">
                <p className="text-[11px] text-gray-400 uppercase tracking-wide mb-0.5">Pagamento Cliente</p>
                <p className="text-sm font-bold text-blue-700">{eur(totais_faturas_cliente.total_com_iva)}</p>
              </div>
            </div>
          )}
        </div>

        {/* ── Secção: Agenciados ──────────────────────────────────────── */}
        {tem_agenciados && (
          <div className="bg-white rounded-xl shadow p-6">
            <SectionHeader title="Agenciados" />
            <div className="space-y-6">
              {dias.filter(d => d.agenciados.length > 0).map(dia => (
                <div key={dia.id}>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">
                      Dia {dia.numero_dia}
                    </span>
                    {dia.data_filmagem && (
                      <span className="text-xs text-gray-400">— {fmtDate(dia.data_filmagem)}</span>
                    )}
                    {dia.tipo && (
                      <span className="text-[10px] bg-gray-100 text-gray-500 px-2 py-0.5 rounded-full">{dia.tipo}</span>
                    )}
                    <span className="text-xs text-gray-400 ml-auto">{dia.agenciados.length} agenciado{dia.agenciados.length !== 1 ? 's' : ''}</span>
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-gray-100">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-gray-50 border-b border-gray-100">
                          <th className="text-left px-4 py-2 text-xs font-medium text-gray-500">Agenciado</th>
                          <th className="text-right px-4 py-2 text-xs font-medium text-gray-500">Cachet OUT</th>
                          <th className="text-right px-4 py-2 text-xs font-medium text-gray-500">Cachet EM</th>
                          <th className="text-right px-4 py-2 text-xs font-medium text-gray-500">Lucro</th>
                          <th className="text-center px-4 py-2 text-xs font-medium text-gray-500">Pagamento</th>
                          <th className="text-center px-4 py-2 text-xs font-medium text-gray-500">Presente</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {dia.agenciados.map(ag => (
                          <tr key={ag.user_info_id} className="hover:bg-gray-50/50">
                            <td className="px-4 py-2 text-gray-800">{ag.nome}</td>
                            <td className="px-4 py-2 text-right">
                              {ag.foi_pago
                                ? <span className="text-red-700">{eur(ag.cachet_out)}</span>
                                : <span className="text-gray-300">—</span>}
                            </td>
                            <td className="px-4 py-2 text-right text-blue-700">{eur(ag.cachet_em)}</td>
                            <td className={`px-4 py-2 text-right font-semibold ${ag.lucro >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                              {ag.lucro >= 0 ? '+' : ''}{eur(ag.lucro)}
                            </td>
                            <td className="px-4 py-2 text-center">
                              {ag.foi_pago
                                ? <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2.5 py-0.5">
                                    Pago{ag.data_pagamento ? ` — ${fmtDate(ag.data_pagamento)}` : ''}
                                  </span>
                                : <span className="inline-flex items-center text-xs font-medium text-gray-500 bg-gray-100 border border-gray-200 rounded-full px-2.5 py-0.5">
                                    Por Faturar
                                  </span>}
                            </td>
                            <td className="px-4 py-2 text-center">
                              {ag.foi_filmagem
                                ? <span className="text-emerald-600 font-bold text-base">✓</span>
                                : <span className="text-gray-300">—</span>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="border-t border-gray-200">
                        <tr className="bg-gray-50/80">
                          <td className="px-4 py-2 text-xs font-semibold text-gray-600">Subtotal dia {dia.numero_dia}</td>
                          <td className="px-4 py-2 text-right text-xs font-bold text-red-700">
                            {eur(dia.agenciados.reduce((s, a) => s + a.cachet_out, 0))}
                          </td>
                          <td className="px-4 py-2 text-right text-xs font-bold text-blue-700">
                            {eur(dia.agenciados.reduce((s, a) => s + a.cachet_em, 0))}
                          </td>
                          <td className="px-4 py-2 text-right text-xs font-bold text-emerald-700">
                            {eur(dia.agenciados.reduce((s, a) => s + a.lucro, 0))}
                          </td>
                          <td></td>
                          <td></td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              ))}
            </div>
            <TotaisBar totais={totais_agenciados} />
          </div>
        )}

        {/* ── Secção: Horas Extra Agenciados ──────────────────────────── */}
        {tem_horas_extra_agenciados && (
          <div className="bg-white rounded-xl shadow p-6">
            <SectionHeader title="Horas Extra — Agenciados" />
            <div className="space-y-6">
              {dias.filter(d => d.horas_extra_agenciados.length > 0).map(dia => (
                <div key={dia.id}>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">Dia {dia.numero_dia}</span>
                    {dia.data_filmagem && <span className="text-xs text-gray-400">— {fmtDate(dia.data_filmagem)}</span>}
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-gray-100">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-orange-50 border-b border-orange-100">
                          <th className="text-left px-4 py-2 text-xs font-medium text-gray-500">Agenciado</th>
                          <th className="text-right px-4 py-2 text-xs font-medium text-gray-500">Nº Horas</th>
                          <th className="text-right px-4 py-2 text-xs font-medium text-gray-500">€/h OUT</th>
                          <th className="text-right px-4 py-2 text-xs font-medium text-gray-500">€/h EM</th>
                          <th className="text-right px-4 py-2 text-xs font-medium text-gray-500">Total OUT</th>
                          <th className="text-right px-4 py-2 text-xs font-medium text-gray-500">Total EM</th>
                          <th className="text-right px-4 py-2 text-xs font-medium text-gray-500">Lucro</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {dia.horas_extra_agenciados.map(he => (
                          <tr key={he.user_info_id} className="hover:bg-gray-50/50">
                            <td className="px-4 py-2 text-gray-800">{he.nome}</td>
                            <td className="px-4 py-2 text-right text-gray-600">{he.numero_horas}h</td>
                            <td className="px-4 py-2 text-right text-red-700">{eur(he.valor_hora_out)}</td>
                            <td className="px-4 py-2 text-right text-blue-700">{he.valor_hora_em > 0 ? eur(he.valor_hora_em) : <span className="text-gray-300">—</span>}</td>
                            <td className="px-4 py-2 text-right text-red-700">{eur(he.total_out)}</td>
                            <td className="px-4 py-2 text-right text-blue-700">{he.total_em > 0 ? eur(he.total_em) : <span className="text-gray-300">—</span>}</td>
                            <td className={`px-4 py-2 text-right font-semibold ${he.lucro >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                              {he.total_em > 0 ? `${he.lucro >= 0 ? '+' : ''}${eur(he.lucro)}` : <span className="text-gray-300">—</span>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
            <TotaisBar totais={totais_horas_extra_agenciados} />
          </div>
        )}

        {/* ── Secção: Crowds ──────────────────────────────────────────── */}
        {tem_crowds && (
          <div className="bg-white rounded-xl shadow p-6">
            <SectionHeader title="Crowds" />
            <div className="space-y-6">
              {dias.filter(d => d.crowds.length > 0).map(dia => (
                <div key={dia.id}>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">Dia {dia.numero_dia}</span>
                    {dia.data_filmagem && <span className="text-xs text-gray-400">— {fmtDate(dia.data_filmagem)}</span>}
                    <span className="text-xs text-gray-400 ml-auto">{dia.crowds.length} crowd{dia.crowds.length !== 1 ? 's' : ''}</span>
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-gray-100">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-purple-50 border-b border-purple-100">
                          <th className="text-left px-4 py-2 text-xs font-medium text-gray-500">Crowd</th>
                          <th className="text-right px-4 py-2 text-xs font-medium text-gray-500">Cachet OUT</th>
                          <th className="text-right px-4 py-2 text-xs font-medium text-gray-500">Cachet EM</th>
                          <th className="text-right px-4 py-2 text-xs font-medium text-gray-500">Lucro</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {dia.crowds.map(cr => (
                          <tr key={cr.user_info_id} className="hover:bg-gray-50/50">
                            <td className="px-4 py-2 text-gray-800">{cr.nome}</td>
                            <td className="px-4 py-2 text-right text-red-700">{eur(cr.cachet_out)}</td>
                            <td className="px-4 py-2 text-right text-blue-700">{eur(cr.cachet_em)}</td>
                            <td className={`px-4 py-2 text-right font-semibold ${cr.lucro >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                              {cr.lucro >= 0 ? '+' : ''}{eur(cr.lucro)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot className="border-t border-gray-200">
                        <tr className="bg-gray-50/80">
                          <td className="px-4 py-2 text-xs font-semibold text-gray-600">Subtotal dia {dia.numero_dia}</td>
                          <td className="px-4 py-2 text-right text-xs font-bold text-red-700">
                            {eur(dia.crowds.reduce((s, c) => s + c.cachet_out, 0))}
                          </td>
                          <td className="px-4 py-2 text-right text-xs font-bold text-blue-700">
                            {eur(dia.crowds.reduce((s, c) => s + c.cachet_em, 0))}
                          </td>
                          <td className="px-4 py-2 text-right text-xs font-bold text-emerald-700">
                            {eur(dia.crowds.reduce((s, c) => s + c.lucro, 0))}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                  </div>
                </div>
              ))}
            </div>
            <TotaisBar totais={totais_crowds} />
          </div>
        )}

        {/* ── Secção: Horas Extra Crowds ───────────────────────────────── */}
        {tem_horas_extra_crowds && (
          <div className="bg-white rounded-xl shadow p-6">
            <SectionHeader title="Horas Extra — Crowds" />
            <div className="space-y-6">
              {dias.filter(d => d.horas_extra_crowds.length > 0).map(dia => (
                <div key={dia.id}>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-xs font-bold text-gray-700 uppercase tracking-wider">Dia {dia.numero_dia}</span>
                    {dia.data_filmagem && <span className="text-xs text-gray-400">— {fmtDate(dia.data_filmagem)}</span>}
                  </div>
                  <div className="overflow-x-auto rounded-lg border border-gray-100">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="bg-purple-50 border-b border-purple-100">
                          <th className="text-left px-4 py-2 text-xs font-medium text-gray-500">Crowd</th>
                          <th className="text-right px-4 py-2 text-xs font-medium text-gray-500">Nº Horas</th>
                          <th className="text-right px-4 py-2 text-xs font-medium text-gray-500">€/h OUT</th>
                          <th className="text-right px-4 py-2 text-xs font-medium text-gray-500">€/h EM</th>
                          <th className="text-right px-4 py-2 text-xs font-medium text-gray-500">Total OUT</th>
                          <th className="text-right px-4 py-2 text-xs font-medium text-gray-500">Total EM</th>
                          <th className="text-right px-4 py-2 text-xs font-medium text-gray-500">Lucro</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-50">
                        {dia.horas_extra_crowds.map(he => (
                          <tr key={he.user_info_id} className="hover:bg-gray-50/50">
                            <td className="px-4 py-2 text-gray-800">{he.nome}</td>
                            <td className="px-4 py-2 text-right text-gray-600">{he.numero_horas}h</td>
                            <td className="px-4 py-2 text-right text-red-700">{eur(he.valor_hora_out)}</td>
                            <td className="px-4 py-2 text-right text-blue-700">{he.valor_hora_em > 0 ? eur(he.valor_hora_em) : <span className="text-gray-300">—</span>}</td>
                            <td className="px-4 py-2 text-right text-red-700">{eur(he.total_out)}</td>
                            <td className="px-4 py-2 text-right text-blue-700">{he.total_em > 0 ? eur(he.total_em) : <span className="text-gray-300">—</span>}</td>
                            <td className={`px-4 py-2 text-right font-semibold ${he.lucro >= 0 ? 'text-emerald-700' : 'text-red-600'}`}>
                              {he.total_em > 0 ? `${he.lucro >= 0 ? '+' : ''}${eur(he.lucro)}` : <span className="text-gray-300">—</span>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
            <TotaisBar totais={totais_horas_extra_crowds} />
          </div>
        )}

        {/* ── Sem dados ────────────────────────────────────────────────── */}
        {!tem_agenciados && !tem_crowds && !tem_horas_extra_agenciados && !tem_horas_extra_crowds && !temFaturas && (
          <div className="bg-white rounded-xl shadow p-12 text-center">
            <p className="text-gray-400 text-sm">Nenhum dado financeiro registado para esta proposta.</p>
            <p className="text-gray-400 text-xs mt-1">Adiciona agenciados e crowds aos dias de filmagem na página de edição.</p>
            <Link href={`/dashboard/propostas/${id}/editar`}
              className="mt-4 inline-block bg-brand-600 text-white px-5 py-2 rounded-lg hover:bg-brand-700 transition text-sm font-medium">
              Editar proposta
            </Link>
          </div>
        )}

        {/* ── Resumo Final ─────────────────────────────────────────────── */}
        {(tem_agenciados || tem_crowds || tem_horas_extra_agenciados || tem_horas_extra_crowds || temFaturas) && (
          <div className={`rounded-xl shadow p-6 border-2 ${lucroGeral ? 'bg-emerald-50 border-emerald-200' : 'bg-red-50 border-red-200'}`}>
            <h2 className="text-base font-bold text-gray-800 mb-5">Resumo Final</h2>

            <div className="overflow-x-auto rounded-lg border border-gray-200 bg-white mb-4">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-200">
                    <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wider">Secção</th>
                    <th className="text-right px-4 py-3 text-xs font-medium text-red-500 uppercase tracking-wider">Total OUT</th>
                    <th className="text-right px-4 py-3 text-xs font-medium text-blue-500 uppercase tracking-wider">Total EM</th>
                    <th className="text-right px-4 py-3 text-xs font-medium text-emerald-600 uppercase tracking-wider">Lucro</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {temFaturas && (
                    <tr>
                      <td className="py-2 px-4 text-sm text-gray-600">Faturas Cliente</td>
                      <td className="py-2 px-4 text-sm text-right text-gray-300">—</td>
                      <td className="py-2 px-4 text-sm text-right text-blue-700">{eur(totais_faturas_cliente.total_com_iva)}</td>
                      <td className="py-2 px-4 text-sm text-right text-gray-300">—</td>
                    </tr>
                  )}
                  {tem_agenciados && <TotaisRow label="Agenciados" totais={totais_agenciados} />}
                  {tem_horas_extra_agenciados && <TotaisRow label="Horas Extra — Agenciados" totais={totais_horas_extra_agenciados} />}
                  {tem_crowds && <TotaisRow label="Crowds" totais={totais_crowds} />}
                  {tem_horas_extra_crowds && <TotaisRow label="Horas Extra — Crowds" totais={totais_horas_extra_crowds} />}
                </tbody>
                <tfoot className="border-t-2 border-gray-300">
                  <TotaisRow label="TOTAL GERAL" totais={totais_gerais} accent />
                </tfoot>
              </table>
            </div>

            {/* Destaque do lucro */}
            <div className={`rounded-xl px-8 py-5 text-center ${lucroGeral ? 'bg-emerald-100' : 'bg-red-100'}`}>
              <p className="text-xs font-semibold uppercase tracking-widest text-gray-500 mb-1">Lucro Total</p>
              <p className={`text-4xl font-extrabold tracking-tight ${lucroGeral ? 'text-emerald-700' : 'text-red-600'}`}>
                {lucroGeral ? '+' : ''}{eur(totais_gerais.lucro)}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {eur(totais_gerais.total_em)} recebido — {eur(totais_gerais.total_out)} pago
                {temFaturas && ` · Faturado ao cliente: ${eur(totais_faturas_cliente.total_com_iva)}`}
              </p>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
