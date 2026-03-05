'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter, useParams } from 'next/navigation';
import { whatsappAPI, propostasAPI } from '@/lib/api';
import Link from 'next/link';

// ─── Types ───────────────────────────────────────────────────────────────────

interface AgenciadoResposta {
  agenciado_id: number;
  nome: string;
  telemovel: string;
  status: 'disponivel' | 'indisponivel' | 'disponivel_parcial' | 'sem_resposta';
  texto_limitacao: string | null;
  respondido_em: string | null;
  mensagem_enviada_em: string | null;
}

interface DiaRespostas {
  dia_filmagem_id: number;
  numero_dia: number;
  data: string;
  dia_semana: string;
  total_convocados: number;
  total_disponiveis: number;
  total_indisponiveis: number;
  total_parciais: number;
  total_sem_resposta: number;
  agenciados: AgenciadoResposta[];
}

interface PropostaBasic {
  id: number;
  nome: string;
  produtora: string;
}

type Filtro = 'todos' | 'disponivel' | 'indisponivel' | 'disponivel_parcial' | 'sem_resposta';

const STATUS_DISPLAY: Record<string, { icon: string; label: string; bg: string; text: string }> = {
  disponivel:          { icon: '✅', label: 'Disponivel',     bg: 'bg-green-50',  text: 'text-green-700' },
  indisponivel:        { icon: '❌', label: 'Indisponivel',   bg: 'bg-red-50',    text: 'text-red-700' },
  disponivel_parcial:  { icon: '🕐', label: 'Parcial',        bg: 'bg-orange-50', text: 'text-orange-700' },
  sem_resposta:        { icon: '⏳', label: 'Sem Resposta',   bg: 'bg-gray-50',   text: 'text-gray-500' },
};

const FILTRO_BUTTONS: { key: Filtro; label: string }[] = [
  { key: 'todos', label: 'Todos' },
  { key: 'disponivel', label: 'Disponiveis' },
  { key: 'indisponivel', label: 'Indisponiveis' },
  { key: 'disponivel_parcial', label: 'Parcialmente' },
  { key: 'sem_resposta', label: 'Sem Resposta' },
];

// ─── Component ───────────────────────────────────────────────────────────────

export default function RespostasPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const propostaId = Number(params.id);

  const [proposta, setProposta] = useState<PropostaBasic | null>(null);
  const [dias, setDias] = useState<DiaRespostas[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [expandedDays, setExpandedDays] = useState<Set<number>>(new Set());
  const [dayFilters, setDayFilters] = useState<Record<number, Filtro>>({});

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [user, loading, router]);

  useEffect(() => {
    if (user && propostaId) load();
  }, [user, propostaId]);

  const load = async () => {
    setLoadingData(true);
    try {
      const [propostaData, respostasData] = await Promise.all([
        propostasAPI.getById(propostaId),
        whatsappAPI.getRespostas({ proposta_id: propostaId }),
      ]);
      setProposta(propostaData);
      const diasArr = respostasData as DiaRespostas[];
      setDias(diasArr);

      // Auto-expand the day with most recent messages
      if (diasArr.length > 0) {
        let latestDiaId = diasArr[0].dia_filmagem_id;
        let latestDate = '';
        for (const d of diasArr) {
          for (const ag of d.agenciados) {
            const dt = ag.mensagem_enviada_em || '';
            if (dt > latestDate) {
              latestDate = dt;
              latestDiaId = d.dia_filmagem_id;
            }
          }
        }
        setExpandedDays(new Set([latestDiaId]));
      }
    } catch {
      // ignore
    } finally {
      setLoadingData(false);
    }
  };

  const toggleDay = (diaId: number) => {
    setExpandedDays(prev => {
      const next = new Set(prev);
      if (next.has(diaId)) next.delete(diaId);
      else next.add(diaId);
      return next;
    });
  };

  const getDayFilter = (diaId: number): Filtro => dayFilters[diaId] || 'todos';

  const setDayFilter = (diaId: number, filtro: Filtro) => {
    setDayFilters(prev => ({ ...prev, [diaId]: filtro }));
  };

  const filterAgenciados = (agenciados: AgenciadoResposta[], filtro: Filtro) => {
    if (filtro === 'todos') return agenciados;
    return agenciados.filter(a => a.status === filtro);
  };

  // Global totals
  const totals = dias.reduce(
    (acc, d) => ({
      convocados: acc.convocados + d.total_convocados,
      disponiveis: acc.disponiveis + d.total_disponiveis,
      indisponiveis: acc.indisponiveis + d.total_indisponiveis,
      parciais: acc.parciais + d.total_parciais,
      sem_resposta: acc.sem_resposta + d.total_sem_resposta,
    }),
    { convocados: 0, disponiveis: 0, indisponiveis: 0, parciais: 0, sem_resposta: 0 },
  );

  if (loading || !user) return <div className="min-h-screen flex items-center justify-center">A carregar...</div>;
  if (loadingData) return <div className="min-h-screen flex items-center justify-center">A carregar respostas...</div>;

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Navbar */}
      <nav className="bg-brand-600 shadow-lg">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center space-x-2 text-sm">
              <Link href="/dashboard"><img src="/logo.jpg" alt="Logo" className="h-10 object-contain" /></Link>
              <span className="text-white/40">/</span>
              <Link href="/dashboard/propostas" className="text-white/70 hover:text-white">Propostas</Link>
              <span className="text-white/40">/</span>
              <Link href={`/dashboard/propostas/${propostaId}`} className="text-white/70 hover:text-white truncate max-w-[150px]">{proposta?.nome}</Link>
              <span className="text-white/40">/</span>
              <span className="text-white font-medium">Respostas WhatsApp</span>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-5">
        {/* Header with global totals */}
        <div className="bg-white rounded-xl shadow p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-xl font-bold text-gray-900">Respostas WhatsApp</h1>
              <p className="text-sm text-gray-500 mt-1">{proposta?.nome} — {proposta?.produtora}</p>
            </div>
            <button
              onClick={load}
              className="px-3 py-1.5 text-sm text-brand-600 hover:text-brand-800 border border-brand-200 rounded-lg hover:bg-brand-50 transition"
            >
              Atualizar
            </button>
          </div>

          {totals.convocados > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mt-5 pt-4 border-t border-gray-100">
              <CounterCard label="Convocados" value={totals.convocados} color="gray" />
              <CounterCard label="Disponiveis" value={totals.disponiveis} color="green" />
              <CounterCard label="Indisponiveis" value={totals.indisponiveis} color="red" />
              <CounterCard label="Parciais" value={totals.parciais} color="orange" />
              <CounterCard label="Sem Resposta" value={totals.sem_resposta} color="gray" />
            </div>
          )}
        </div>

        {/* Accordion per day */}
        {dias.length === 0 ? (
          <div className="bg-white rounded-xl shadow p-8 text-center text-gray-400">
            Nenhum dia de filmagem nesta proposta.
          </div>
        ) : (
          <div className="space-y-3">
            {dias.map(dia => {
              const isExpanded = expandedDays.has(dia.dia_filmagem_id);
              const filtro = getDayFilter(dia.dia_filmagem_id);
              const filtered = filterAgenciados(dia.agenciados, filtro);

              return (
                <div key={dia.dia_filmagem_id} className="bg-white rounded-xl shadow overflow-hidden">
                  {/* Accordion header — always visible */}
                  <button
                    onClick={() => toggleDay(dia.dia_filmagem_id)}
                    className="w-full px-5 py-4 flex items-center justify-between hover:bg-gray-50 transition"
                  >
                    <div className="flex flex-wrap items-center gap-3">
                      <div className="text-left">
                        <span className="font-semibold text-gray-900">
                          Dia {dia.numero_dia}
                        </span>
                        {dia.data && (
                          <span className="text-gray-500 ml-2">
                            {dia.data} — {dia.dia_semana}
                          </span>
                        )}
                      </div>

                      {dia.total_convocados > 0 && (
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="text-gray-400">{dia.total_convocados} convocados</span>
                          <span className="text-gray-300">|</span>
                          {dia.total_disponiveis > 0 && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-green-50 text-green-700 font-medium">
                              ✅ {dia.total_disponiveis}
                            </span>
                          )}
                          {dia.total_indisponiveis > 0 && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-red-50 text-red-700 font-medium">
                              ❌ {dia.total_indisponiveis}
                            </span>
                          )}
                          {dia.total_parciais > 0 && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-orange-50 text-orange-700 font-medium">
                              🕐 {dia.total_parciais}
                            </span>
                          )}
                          {dia.total_sem_resposta > 0 && (
                            <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-500 font-medium">
                              ⏳ {dia.total_sem_resposta}
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    <span className="text-gray-400 text-lg ml-3 shrink-0">
                      {isExpanded ? '▲' : '▼'}
                    </span>
                  </button>

                  {/* Expanded content */}
                  {isExpanded && (
                    <div className="border-t border-gray-100 px-5 pb-5">
                      {dia.total_convocados === 0 ? (
                        <p className="text-sm text-gray-400 text-center py-6">
                          Nenhuma mensagem enviada para este dia.
                        </p>
                      ) : (
                        <>
                          {/* Per-day filters */}
                          <div className="flex flex-wrap gap-1.5 py-3">
                            {FILTRO_BUTTONS.map(f => (
                              <button
                                key={f.key}
                                onClick={() => setDayFilter(dia.dia_filmagem_id, f.key)}
                                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition ${
                                  filtro === f.key
                                    ? 'bg-brand-600 text-white'
                                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                                }`}
                              >
                                {f.label}
                              </button>
                            ))}
                          </div>

                          {/* Table */}
                          <div className="border border-gray-200 rounded-lg overflow-hidden">
                            <div className="overflow-x-auto">
                              <table className="w-full text-sm">
                                <thead>
                                  <tr className="bg-gray-50 text-left text-xs text-gray-500 border-b border-gray-100">
                                    <th className="px-4 py-2.5 font-medium">Nome</th>
                                    <th className="px-4 py-2.5 font-medium">Telemovel</th>
                                    <th className="px-4 py-2.5 font-medium">Status</th>
                                    <th className="px-4 py-2.5 font-medium">Limitacao</th>
                                    <th className="px-4 py-2.5 font-medium">Respondido Em</th>
                                  </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-50">
                                  {filtered.length === 0 ? (
                                    <tr>
                                      <td colSpan={5} className="px-4 py-6 text-center text-gray-400 text-xs">
                                        Nenhum resultado para este filtro.
                                      </td>
                                    </tr>
                                  ) : (
                                    filtered.map(ag => {
                                      const st = STATUS_DISPLAY[ag.status] || STATUS_DISPLAY.sem_resposta;
                                      return (
                                        <tr key={ag.agenciado_id} className="hover:bg-gray-50/50">
                                          <td className="px-4 py-2.5">
                                            <Link
                                              href={`/dashboard/agenciados/${ag.agenciado_id}`}
                                              className="text-brand-600 hover:text-brand-800 font-medium"
                                            >
                                              {ag.nome}
                                            </Link>
                                          </td>
                                          <td className="px-4 py-2.5 text-gray-600 font-mono text-xs">
                                            {ag.telemovel || '—'}
                                          </td>
                                          <td className="px-4 py-2.5">
                                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${st.bg} ${st.text}`}>
                                              {st.icon} {st.label}
                                            </span>
                                          </td>
                                          <td className="px-4 py-2.5 text-gray-600 text-xs max-w-[200px] truncate" title={ag.texto_limitacao || ''}>
                                            {ag.status === 'disponivel_parcial' && ag.texto_limitacao
                                              ? ag.texto_limitacao
                                              : '—'}
                                          </td>
                                          <td className="px-4 py-2.5 text-gray-500 text-xs">
                                            {ag.respondido_em
                                              ? formatDateTime(ag.respondido_em)
                                              : '—'}
                                          </td>
                                        </tr>
                                      );
                                    })
                                  )}
                                </tbody>
                              </table>
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function formatDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString('pt-PT', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

const COLOR_MAP: Record<string, string> = {
  green: 'text-green-700 bg-green-50',
  red: 'text-red-700 bg-red-50',
  orange: 'text-orange-700 bg-orange-50',
  gray: 'text-gray-700 bg-gray-50',
};

function CounterCard({ label, value, color }: { label: string; value: number; color: string }) {
  const cls = COLOR_MAP[color] || COLOR_MAP.gray;
  return (
    <div className={`rounded-lg p-3 text-center ${cls}`}>
      <p className="text-2xl font-bold">{value}</p>
      <p className="text-[10px] uppercase font-medium mt-0.5 opacity-70">{label}</p>
    </div>
  );
}
