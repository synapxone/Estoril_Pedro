'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import { emailsAPI } from '@/lib/api';
import Link from 'next/link';

interface EmailRow {
  id: number;
  tipo: string;
  agenciado: number | null;
  agenciado_nome: string | null;
  email_destino: string;
  assunto: string;
  proposta: number | null;
  proposta_nome: string | null;
  valor_total: string | null;
  data_participacao: string | null;
  enviado_em: string;
  enviado_por_nome: string | null;
  estado: string;
}

interface PageData {
  count: number;
  next: string | null;
  previous: string | null;
  results: EmailRow[];
}

const fmtDate = (v: string | null | undefined) => {
  if (!v) return '—';
  try {
    return new Date(v.includes('T') ? v : v + 'T00:00:00')
      .toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' });
  } catch { return String(v); }
};

const fmtDateTime = (v: string | null | undefined) => {
  if (!v) return '—';
  try {
    const d = new Date(v);
    return d.toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' })
      + ' ' + d.toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
  } catch { return String(v); }
};

const fmtEur = (v: string | number | null | undefined) => {
  if (v === null || v === undefined || v === '') return '—';
  const n = typeof v === 'number' ? v : parseFloat(String(v));
  return isNaN(n) ? String(v) : `${n.toLocaleString('pt-PT', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
};

export default function EmailsPage() {
  const { user, loading: authLoading } = useAuth();
  const router = useRouter();

  const [data, setData] = useState<PageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [tipoFilter, setTipoFilter] = useState<'' | 'financeiro' | 'geral'>('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (!authLoading && !user) router.push('/login');
  }, [user, authLoading, router]);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, unknown> = { page };
      if (search.trim()) params.search = search.trim();
      if (tipoFilter) params.tipo = tipoFilter;
      const res = await emailsAPI.getHistorico(params);
      setData(res);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, [page, search, tipoFilter]);

  useEffect(() => { if (user) load(); }, [user, load]);

  // Debounced search
  const [searchInput, setSearchInput] = useState('');
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput);
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [searchInput]);

  const totalPages = data ? Math.ceil(data.count / 25) : 0;

  if (authLoading || !user) {
    return <div className="min-h-screen flex items-center justify-center"><p className="text-xl">A carregar...</p></div>;
  }

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Navbar */}
      <nav className="bg-brand-600 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center gap-4">
              <Link href="/dashboard">
                <img src="/logo.jpg" alt="Estoril Models" className="h-10 object-contain cursor-pointer" />
              </Link>
              <span className="text-white/80 text-sm hidden sm:inline">/ Emails</span>
            </div>
            <div className="flex items-center gap-3">
              <Link href="/dashboard" className="text-white/70 hover:text-white text-sm transition">Dashboard</Link>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-800">Historico de Emails</h1>
          <p className="text-gray-500 text-sm mt-1">
            {data ? `${data.count} email${data.count !== 1 ? 's' : ''} registado${data.count !== 1 ? 's' : ''}` : ''}
          </p>
        </div>

        {/* Search + Filters */}
        <div className="bg-white rounded-lg shadow p-4 mb-6 space-y-4">
          <input
            type="text"
            placeholder="Pesquisar por agenciado, email, proposta ou assunto..."
            value={searchInput}
            onChange={e => setSearchInput(e.target.value)}
            className="w-full border border-gray-300 rounded-lg px-4 py-2.5 text-sm focus:ring-2 focus:ring-brand-500 focus:border-brand-500 outline-none"
          />
          <div className="flex gap-2">
            {(['', 'financeiro', 'geral'] as const).map(t => (
              <button
                key={t}
                onClick={() => { setTipoFilter(t); setPage(1); }}
                className={`px-4 py-1.5 rounded-full text-sm font-medium transition ${
                  tipoFilter === t
                    ? 'bg-brand-600 text-white'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                {t === '' ? 'Todos' : t === 'financeiro' ? 'Financeiro' : 'Geral'}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        <div className="bg-white rounded-lg shadow overflow-hidden">
          {loading ? (
            <div className="py-20 text-center text-gray-400">A carregar...</div>
          ) : !data || data.results.length === 0 ? (
            <div className="py-20 text-center">
              <svg className="mx-auto w-12 h-12 text-gray-300 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
              </svg>
              <p className="text-gray-400 text-sm">Nenhum email encontrado</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Tipo</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Agenciado</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Proposta</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Assunto</th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase">Valor</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Data Part.</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Enviado Em</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Enviado Por</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {data.results.map(row => (
                    <tr key={row.id} className="hover:bg-gray-50 transition">
                      {/* Tipo */}
                      <td className="px-4 py-3">
                        <span className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          row.tipo === 'financeiro'
                            ? 'bg-[#7B1C4E]/10 text-[#7B1C4E]'
                            : 'bg-blue-50 text-blue-700'
                        }`}>
                          {row.tipo === 'financeiro' ? 'Financeiro' : 'Geral'}
                        </span>
                      </td>
                      {/* Agenciado */}
                      <td className="px-4 py-3">
                        {row.agenciado && row.agenciado_nome ? (
                          <Link
                            href={`/dashboard/agenciados/${row.agenciado}`}
                            className="text-brand-600 hover:underline font-medium"
                          >
                            {row.agenciado_nome}
                          </Link>
                        ) : (
                          <span className="text-gray-500">{row.email_destino || '—'}</span>
                        )}
                      </td>
                      {/* Proposta */}
                      <td className="px-4 py-3">
                        {row.proposta && row.proposta_nome ? (
                          <Link
                            href={`/dashboard/propostas/${row.proposta}`}
                            className="text-brand-600 hover:underline"
                          >
                            {row.proposta_nome}
                          </Link>
                        ) : (
                          <span className="text-gray-400">—</span>
                        )}
                      </td>
                      {/* Assunto */}
                      <td className="px-4 py-3 text-gray-700 max-w-[200px] truncate" title={row.assunto}>
                        {row.assunto.length > 50 ? row.assunto.slice(0, 50) + '...' : row.assunto}
                      </td>
                      {/* Valor */}
                      <td className="px-4 py-3 text-right text-gray-700 whitespace-nowrap">
                        {row.tipo === 'financeiro' ? fmtEur(row.valor_total) : '—'}
                      </td>
                      {/* Data Participação */}
                      <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{fmtDate(row.data_participacao)}</td>
                      {/* Enviado Em */}
                      <td className="px-4 py-3 text-gray-600 whitespace-nowrap">{fmtDateTime(row.enviado_em)}</td>
                      {/* Enviado Por */}
                      <td className="px-4 py-3 text-gray-600 text-xs">{row.enviado_por_nome || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-gray-200 bg-gray-50">
              <p className="text-sm text-gray-500">
                Pagina {page} de {totalPages}
              </p>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page <= 1}
                  className="px-3 py-1.5 text-sm rounded border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
                >
                  Anterior
                </button>
                <button
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page >= totalPages}
                  className="px-3 py-1.5 text-sm rounded border border-gray-300 bg-white hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition"
                >
                  Seguinte
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
