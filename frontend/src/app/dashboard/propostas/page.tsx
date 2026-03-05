'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import { propostasAPI } from '@/lib/api';
import Link from 'next/link';
import PermissionGate from '@/components/PermissionGate';

interface Proposta {
  id: number;
  nome: string;
  produtora: string;
  estado: string;
  total_dias: number;
  data_criacao: string;
  data_criacao_original: string | null;
  data_primeiro_dia: string | null;
  total_geral_faturado: string;
  total_geral_selecionado: string;
  valor_total_pago_c_iva: string;
  nome_factura_1: string;
  email_enviado: string;
}

const ESTADO_BADGES: Record<string, string> = {
  aguardar_inf: 'bg-gray-100 text-gray-700',
  aguardar_selecao: 'bg-blue-100 text-blue-800',
  em_producao: 'bg-yellow-100 text-yellow-800',
  faturado: 'bg-purple-100 text-purple-800',
  fecho_enviado: 'bg-indigo-100 text-indigo-800',
  filmagem_concluida: 'bg-teal-100 text-teal-800',
  pago_concluido: 'bg-green-100 text-green-800',
  sem_selecionados: 'bg-orange-100 text-orange-800',
  orcamento: 'bg-gray-100 text-gray-800',
  pre_selecao: 'bg-blue-100 text-blue-800',
  selecao: 'bg-yellow-100 text-yellow-800',
  confirmado: 'bg-green-100 text-green-800',
  concluido: 'bg-teal-100 text-teal-800',
  cancelado: 'bg-red-100 text-red-800',
};

const ESTADO_LABELS: Record<string, string> = {
  aguardar_inf: 'Aguardar INF',
  aguardar_selecao: 'Aguardar Seleção',
  em_producao: 'Em Produção',
  faturado: 'Faturado',
  fecho_enviado: 'Fecho Enviado',
  filmagem_concluida: 'Filmagem Concluída',
  pago_concluido: 'Pago / Concluído',
  sem_selecionados: 'Sem Selecionados',
  orcamento: 'Orçamento',
  pre_selecao: 'Pré-Seleção',
  selecao: 'Seleção',
  confirmado: 'Confirmado',
  concluido: 'Concluído',
  cancelado: 'Cancelado',
};

function EstadoBadge({ estado }: { estado: string }) {
  return (
    <span className={`px-2 py-1 rounded-full text-xs font-medium whitespace-nowrap ${ESTADO_BADGES[estado] ?? 'bg-gray-100 text-gray-700'}`}>
      {ESTADO_LABELS[estado] ?? estado}
    </span>
  );
}

function fmt(val: string | null | undefined) {
  if (!val || val === '0') return '-';
  return val;
}

function fmtDate(val: string | null | undefined) {
  if (!val) return '-';
  try { return new Date(val).toLocaleDateString('pt-PT'); } catch { return val; }
}

function fmtEur(val: string | null | undefined) {
  if (!val || val === '0') return '-';
  const n = parseFloat(val);
  if (isNaN(n)) return val;
  return `${n.toLocaleString('pt-PT')} €`;
}

const PAGE_SIZE = 20;

export default function PropostasPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [propostas, setPropostas] = useState<Proposta[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [search, setSearch] = useState('');
  const [estadoFilter, setEstadoFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [user, loading, router]);

  useEffect(() => {
    if (user) loadPropostas();
  }, [user, page]);

  // Reset to page 1 when filters change
  useEffect(() => {
    if (page === 1) {
      if (user) loadPropostas();
    } else {
      setPage(1);
    }
  }, [search, estadoFilter]);

  const loadPropostas = async () => {
    setLoadingData(true);
    try {
      const params: Record<string, string | number> = { page };
      if (search) params.search = search;
      if (estadoFilter) params.estado = estadoFilter;
      const data = await propostasAPI.getAll(params);
      setPropostas(data.results ?? data);
      setTotalCount(data.count ?? (data.results ?? data).length);
    } catch (error) {
      console.error('Erro ao carregar propostas:', error);
    } finally {
      setLoadingData(false);
    }
  };

  const goTo = (p: number) => {
    if (p < 1 || p > totalPages) return;
    setPage(p);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Build visible page numbers (up to 7 buttons)
  const pageNumbers = (() => {
    const delta = 3;
    const range: number[] = [];
    for (let i = Math.max(1, page - delta); i <= Math.min(totalPages, page + delta); i++) {
      range.push(i);
    }
    return range;
  })();

  if (loading || !user) {
    return <div className="min-h-screen flex items-center justify-center">A carregar...</div>;
  }

  const start = (page - 1) * PAGE_SIZE + 1;
  const end = Math.min(page * PAGE_SIZE, totalCount);

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Navbar */}
      <nav className="bg-brand-600 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center space-x-4">
              <Link href="/dashboard">
                <img src="/logo.jpg" alt="Estoril Models" className="h-10 object-contain" />
              </Link>
              <span className="text-white/40">/</span>
              <span className="text-white font-medium">Propostas</span>
            </div>
            <div className="flex items-center">
              <PermissionGate modulo="propostas" acao="criar">
                <Link
                  href="/dashboard/propostas/nova"
                  className="bg-white text-brand-600 px-4 py-2 rounded-lg hover:bg-white/90 transition font-medium"
                >
                  + Nova Proposta
                </Link>
              </PermissionGate>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Filtros */}
        <div className="bg-white p-4 rounded-lg shadow mb-6 flex gap-4 flex-wrap items-center">
          <input
            type="text"
            placeholder="Pesquisar por nome, produtora..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && loadPropostas()}
            className="flex-1 min-w-64 px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-transparent"
          />
          <select
            value={estadoFilter}
            onChange={(e) => setEstadoFilter(e.target.value)}
            className="px-4 py-2 border border-gray-300 rounded-lg text-gray-900 focus:ring-2 focus:ring-brand-500"
          >
            <option value="">Todos os estados</option>
            <option value="aguardar_inf">Aguardar INF Filmagem</option>
            <option value="aguardar_selecao">Aguardar Seleção</option>
            <option value="em_producao">Em Produção</option>
            <option value="faturado">Faturado</option>
            <option value="fecho_enviado">Fecho Enviado</option>
            <option value="filmagem_concluida">Filmagem Concluída</option>
            <option value="pago_concluido">Pago / Concluído</option>
            <option value="sem_selecionados">Sem Selecionados</option>
          </select>
          <button
            onClick={() => { setPage(1); loadPropostas(); }}
            className="bg-gray-200 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-300 transition"
          >
            Pesquisar
          </button>
        </div>

        {/* Lista */}
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-200 flex items-center justify-between">
            <h2 className="text-xl font-bold text-gray-800">
              Propostas ({totalCount})
            </h2>
            {totalCount > 0 && (
              <span className="text-sm text-gray-500">
                A mostrar {start}–{end} de {totalCount}
              </span>
            )}
          </div>

          {loadingData ? (
            <div className="text-center py-12 text-gray-500">A carregar propostas...</div>
          ) : propostas.length === 0 ? (
            <div className="text-center py-12">
              <p className="text-gray-500 text-lg">Nenhuma proposta encontrada</p>
              <Link
                href="/dashboard/propostas/nova"
                className="mt-4 inline-block bg-brand-600 text-white px-6 py-2 rounded-lg hover:bg-brand-700 transition"
              >
                Criar primeira proposta
              </Link>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Nome</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Produtora</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Estado</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Dias</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Data Filmagem</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Fatura</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Faturado</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Selecionado</th>
                      <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">Total Pago</th>
                      <th className="px-4 py-3 text-center text-xs font-medium text-gray-500 uppercase tracking-wider">Email</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Criação</th>
                      <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200">
                    {propostas.map((p) => (
                      <tr key={p.id} className="hover:bg-gray-50 transition">
                        <td className="px-4 py-3 font-medium text-gray-900 max-w-xs">
                          <span className="block truncate" title={p.nome}>{p.nome}</span>
                        </td>
                        <td className="px-4 py-3 text-gray-700">{fmt(p.produtora)}</td>
                        <td className="px-4 py-3"><EstadoBadge estado={p.estado} /></td>
                        <td className="px-4 py-3 text-gray-700 text-center">
                          {p.total_dias} {p.total_dias === 1 ? 'dia' : 'dias'}
                        </td>
                        <td className="px-4 py-3 text-gray-700 whitespace-nowrap">{fmtDate(p.data_primeiro_dia)}</td>
                        <td className="px-4 py-3 text-gray-700 font-mono text-xs">{fmt(p.nome_factura_1)}</td>
                        <td className="px-4 py-3 text-gray-700 text-right whitespace-nowrap">{fmtEur(p.total_geral_faturado)}</td>
                        <td className="px-4 py-3 text-gray-700 text-right whitespace-nowrap">{fmtEur(p.total_geral_selecionado)}</td>
                        <td className="px-4 py-3 text-gray-900 text-right whitespace-nowrap font-medium">{fmtEur(p.valor_total_pago_c_iva)}</td>
                        <td className="px-4 py-3 text-center">
                          {p.email_enviado === 'yes'
                            ? <span className="text-green-600 font-bold">✓</span>
                            : <span className="text-gray-300">—</span>}
                        </td>
                        <td className="px-4 py-3 text-gray-500 whitespace-nowrap">
                          {fmtDate(p.data_criacao_original ?? p.data_criacao)}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <Link href={`/dashboard/propostas/${p.id}`} className="text-brand-600 hover:text-brand-800 font-medium mr-3">Ver</Link>
                          <Link href={`/dashboard/propostas/${p.id}/editar`} className="text-blue-600 hover:text-blue-800 font-medium mr-3">Editar</Link>
                          <Link href={`/dashboard/propostas/${p.id}/financeiro`} className="text-emerald-600 hover:text-emerald-800 font-medium">Financeiro</Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Paginação */}
              {totalPages > 1 && (
                <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between gap-4">
                  <span className="text-sm text-gray-500">
                    Página {page} de {totalPages}
                  </span>

                  <div className="flex items-center gap-1">
                    {/* Primeira */}
                    <button
                      onClick={() => goTo(1)}
                      disabled={page === 1}
                      className="px-2 py-1 rounded text-sm font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed"
                      title="Primeira página"
                    >
                      «
                    </button>

                    {/* Anterior */}
                    <button
                      onClick={() => goTo(page - 1)}
                      disabled={page === 1}
                      className="px-3 py-1 rounded text-sm font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      ‹ Anterior
                    </button>

                    {/* Números */}
                    {pageNumbers[0] > 1 && (
                      <>
                        <button onClick={() => goTo(1)} className="px-3 py-1 rounded text-sm text-gray-600 hover:bg-gray-100">1</button>
                        {pageNumbers[0] > 2 && <span className="px-1 text-gray-400">…</span>}
                      </>
                    )}

                    {pageNumbers.map((n) => (
                      <button
                        key={n}
                        onClick={() => goTo(n)}
                        className={`px-3 py-1 rounded text-sm font-medium transition ${
                          n === page
                            ? 'bg-brand-600 text-white'
                            : 'text-gray-600 hover:bg-gray-100'
                        }`}
                      >
                        {n}
                      </button>
                    ))}

                    {pageNumbers[pageNumbers.length - 1] < totalPages && (
                      <>
                        {pageNumbers[pageNumbers.length - 1] < totalPages - 1 && <span className="px-1 text-gray-400">…</span>}
                        <button onClick={() => goTo(totalPages)} className="px-3 py-1 rounded text-sm text-gray-600 hover:bg-gray-100">{totalPages}</button>
                      </>
                    )}

                    {/* Próxima */}
                    <button
                      onClick={() => goTo(page + 1)}
                      disabled={page === totalPages}
                      className="px-3 py-1 rounded text-sm font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed"
                    >
                      Próxima ›
                    </button>

                    {/* Última */}
                    <button
                      onClick={() => goTo(totalPages)}
                      disabled={page === totalPages}
                      className="px-2 py-1 rounded text-sm font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed"
                      title="Última página"
                    >
                      »
                    </button>
                  </div>

                  {/* Ir para página */}
                  <div className="flex items-center gap-2 text-sm text-gray-500">
                    <span>Ir para</span>
                    <input
                      type="number"
                      min={1}
                      max={totalPages}
                      defaultValue={page}
                      key={page}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          const val = parseInt((e.target as HTMLInputElement).value);
                          if (!isNaN(val)) goTo(val);
                        }
                      }}
                      className="w-16 px-2 py-1 border border-gray-300 rounded text-center focus:ring-2 focus:ring-brand-500 focus:border-transparent"
                    />
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
