'use client';

import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import { pagamentosAPI } from '@/lib/api';
import Link from 'next/link';

interface PropostaRef {
  id: number | null;
  nome: string;
}

interface Pagamento {
  id: number;
  valor: string | null;
  data_pagamento: string | null;
  descricao: string;
  nome_rv: string;
  numero_rv: string;
  email_usuario: string;
  propostas_a_pagar: string;
  propostas: PropostaRef[];
  agenciado_id: number | null;
  agenciado_nome: string;
}

interface PaginatedResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: Pagamento[];
}

function formatEuro(val: string | null): string {
  if (!val) return '—';
  const n = parseFloat(val);
  return isNaN(n) ? '—' : `€${n.toFixed(2).replace('.', ',')}`;
}

function formatData(val: string | null): string {
  if (!val) return '—';
  const [y, m, d] = val.split('-');
  return `${d}/${m}/${y}`;
}

export default function PagamentosPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [pagamentos, setPagamentos] = useState<Pagamento[]>([]);
  const [count, setCount] = useState(0);
  const [stats, setStats] = useState<{ total: number; total_valor: number } | null>(null);
  const [loadingData, setLoadingData] = useState(true);

  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [ordering, setOrdering] = useState('-data_pagamento');
  const [page, setPage] = useState(1);
  const PAGE_SIZE = 50;

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [user, loading, router]);

  const fetchPagamentos = useCallback(async () => {
    if (!user) return;
    setLoadingData(true);
    try {
      const params: Record<string, string | number> = { ordering, page, page_size: PAGE_SIZE };
      if (search) params.search = search;
      const data: PaginatedResponse = await pagamentosAPI.getAll(params);
      setPagamentos(data.results ?? (data as unknown as Pagamento[]));
      setCount(data.count ?? (data as unknown as Pagamento[]).length ?? 0);
    } catch (e) {
      console.error(e);
    } finally {
      setLoadingData(false);
    }
  }, [user, search, ordering, page]);

  useEffect(() => { fetchPagamentos(); }, [fetchPagamentos]);

  useEffect(() => {
    if (!user) return;
    pagamentosAPI.getStats().then(setStats).catch(() => {});
  }, [user]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setSearch(searchInput);
    setPage(1);
  };

  const totalPages = Math.ceil(count / PAGE_SIZE);

  const sortIcon = (field: string) => {
    if (ordering === field) return ' ↑';
    if (ordering === `-${field}`) return ' ↓';
    return '';
  };

  const toggleSort = (field: string) => {
    setOrdering(prev => prev === `-${field}` ? field : `-${field}`);
    setPage(1);
  };

  if (loading || !user) {
    return <div className="min-h-screen flex items-center justify-center"><div className="text-2xl">A carregar...</div></div>;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Navbar */}
      <nav className="bg-brand-600 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center space-x-2 text-sm">
              <Link href="/dashboard">
                <img src="/logo.jpg" alt="Estoril Models" className="h-10 object-contain" />
              </Link>
              <span className="text-white/40">/</span>
              <span className="text-white font-medium">Pagamentos Efetuados</span>
            </div>
            <div className="flex items-center gap-3">
              <Link href="/dashboard" className="bg-white/20 text-white px-4 py-2 rounded-lg text-sm hover:bg-white/30 transition">
                ← Dashboard
              </Link>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 py-8">

        {/* Stats */}
        {stats && (
          <div className="grid grid-cols-2 gap-4 mb-6">
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 flex items-center gap-4">
              <div className="bg-blue-100 p-3 rounded-full">
                <svg className="w-6 h-6 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" />
                </svg>
              </div>
              <div>
                <p className="text-sm text-gray-500">Total de Pagamentos</p>
                <p className="text-2xl font-bold text-gray-800">{stats.total}</p>
              </div>
            </div>
            <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 flex items-center gap-4">
              <div className="bg-green-100 p-3 rounded-full">
                <svg className="w-6 h-6 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
              </div>
              <div>
                <p className="text-sm text-gray-500">Valor Total Pago</p>
                <p className="text-2xl font-bold text-gray-800">€{stats.total_valor.toLocaleString('pt-PT', { minimumFractionDigits: 2 })}</p>
              </div>
            </div>
          </div>
        )}

        {/* Search + filtros */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-4 flex flex-wrap gap-3 items-center">
          <form onSubmit={handleSearch} className="flex gap-2 flex-1 min-w-64">
            <input
              type="text"
              value={searchInput}
              onChange={e => setSearchInput(e.target.value)}
              placeholder="Pesquisar por nome, email, nº RV..."
              className="flex-1 px-4 py-2 border border-gray-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
            />
            <button type="submit" className="px-4 py-2 bg-brand-600 text-white rounded-lg text-sm hover:bg-brand-700 transition">
              Pesquisar
            </button>
            {search && (
              <button type="button" onClick={() => { setSearch(''); setSearchInput(''); setPage(1); }}
                className="px-3 py-2 bg-gray-100 text-gray-600 rounded-lg text-sm hover:bg-gray-200 transition">
                ✕
              </button>
            )}
          </form>
          <p className="text-sm text-gray-500 ml-auto">{count} registo{count !== 1 ? 's' : ''}</p>
        </div>

        {/* Tabela */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          {loadingData ? (
            <div className="text-center py-16 text-gray-400">A carregar...</div>
          ) : pagamentos.length === 0 ? (
            <div className="text-center py-16 text-gray-400">Sem registos.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    <th
                      className="text-left px-4 py-3 font-semibold text-gray-600 cursor-pointer hover:text-brand-600 select-none"
                      onClick={() => toggleSort('data_pagamento')}
                    >
                      Data{sortIcon('data_pagamento')}
                    </th>
                    <th
                      className="text-left px-4 py-3 font-semibold text-gray-600 cursor-pointer hover:text-brand-600 select-none"
                      onClick={() => toggleSort('nome_rv')}
                    >
                      Nome{sortIcon('nome_rv')}
                    </th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-600">Email</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-600">Nº RV</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-600">Descrição</th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-600">Propostas</th>
                    <th
                      className="text-right px-4 py-3 font-semibold text-gray-600 cursor-pointer hover:text-brand-600 select-none"
                      onClick={() => toggleSort('valor')}
                    >
                      Valor{sortIcon('valor')}
                    </th>
                    <th className="text-left px-4 py-3 font-semibold text-gray-600">Agenciado</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {pagamentos.map(p => (
                    <tr key={p.id} className="hover:bg-gray-50 transition">
                      <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{formatData(p.data_pagamento)}</td>
                      <td className="px-4 py-3 font-medium text-gray-800">{p.nome_rv || '—'}</td>
                      <td className="px-4 py-3 text-gray-500 text-xs">{p.email_usuario || '—'}</td>
                      <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">{p.numero_rv || '—'}</td>
                      <td className="px-4 py-3 text-gray-500 max-w-xs truncate" title={p.descricao}>{p.descricao || '—'}</td>
                      <td className="px-4 py-3">
                        {p.propostas && p.propostas.length > 0 ? (
                          <div className="flex flex-col gap-1">
                            {p.propostas.map((pr, i) => (
                              pr.id ? (
                                <Link
                                  key={i}
                                  href={`/dashboard/propostas/${pr.id}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs text-brand-600 hover:underline leading-tight"
                                >
                                  {pr.nome}
                                </Link>
                              ) : (
                                <span key={i} className="text-xs text-gray-400 leading-tight">{pr.nome}</span>
                              )
                            ))}
                          </div>
                        ) : (
                          <span className="text-gray-300 text-xs">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right font-semibold text-green-700 whitespace-nowrap">{formatEuro(p.valor)}</td>
                      <td className="px-4 py-3">
                        {p.agenciado_id ? (
                          <Link
                            href={`/dashboard/agenciados/${p.agenciado_id}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-brand-600 hover:underline text-xs"
                          >
                            {p.agenciado_nome}
                          </Link>
                        ) : (
                          <span className="text-gray-400 text-xs">{p.agenciado_nome || '—'}</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Paginação */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-100 bg-gray-50">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="px-3 py-1.5 text-sm rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-white transition"
              >
                ← Anterior
              </button>
              <span className="text-sm text-gray-600">
                Página {page} de {totalPages}
              </span>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="px-3 py-1.5 text-sm rounded-lg border border-gray-200 disabled:opacity-40 hover:bg-white transition"
              >
                Próxima →
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
