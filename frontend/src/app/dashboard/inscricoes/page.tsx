'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import { agenciadosAPI, MEDIA_BASE } from '@/lib/api';
import Link from 'next/link';

function photoUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('//')) return `https:${url}`;
  if (url.startsWith('/')) return `${MEDIA_BASE}${url}`;
  return url;
}

interface Agenciado {
  id: number;
  nome_artistico: string;
  nome_completo: string;
  email: string;
  telemovel: string;
  status: string;
  data_criacao: string | null;
  foto_perfil: string | null;
  idade: number | null;
  genero: string;
}

const STATUS_LABEL: Record<string, { label: string; cls: string }> = {
  pending:  { label: 'Pendente',  cls: 'bg-yellow-100 text-yellow-800' },
  approved: { label: 'Aprovado',  cls: 'bg-green-100  text-green-800'  },
  rejected: { label: 'Rejeitado', cls: 'bg-red-100    text-red-800'    },
  draft:    { label: 'Rascunho',  cls: 'bg-gray-100   text-gray-600'   },
};

const PAGE_SIZE = 20;

export default function InscricoesPage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [agenciados, setAgenciados] = useState<Agenciado[]>([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [ordering, setOrdering] = useState<'-data_criacao' | 'data_criacao'>('-data_criacao');
  const [loadingData, setLoadingData] = useState(true);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => { if (!loading && !user) router.push('/login'); }, [user, loading, router]);

  const load = useCallback(async () => {
    setLoadingData(true);
    try {
      const data = await agenciadosAPI.getAll({
        ordering,
        search,
        page,
        page_size: PAGE_SIZE,
      });
      setAgenciados(data.results ?? data);
      setCount(data.count ?? (data.results ?? data).length);
    } catch { /* silent */ } finally {
      setLoadingData(false);
    }
  }, [search, page, ordering]);

  useEffect(() => { if (user) load(); }, [user, load]);

  const handleSearch = (val: string) => {
    setSearchInput(val);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    searchTimer.current = setTimeout(() => { setSearch(val); setPage(1); }, 400);
  };

  const totalPages = Math.ceil(count / PAGE_SIZE);
  const fmtDate = (d: string | null) => d ? new Date(d).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';

  if (loading || !user) return <div className="min-h-screen flex items-center justify-center"><div className="text-2xl">A carregar...</div></div>;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Navbar */}
      <nav className="bg-brand-600 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-3">
              <Link href="/dashboard"><img src="/logo.jpg" alt="Estoril Models" className="h-10 object-contain" /></Link>
              <span className="text-white/40">/</span>
              <span className="text-white font-medium">Gerir Inscrições</span>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* Search */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-4 mb-6 flex gap-3 flex-wrap items-center">
          <input
            type="text"
            placeholder="Pesquisar por nome, email..."
            value={searchInput}
            onChange={e => handleSearch(e.target.value)}
            className="flex-1 min-w-48 px-4 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-brand-400 outline-none text-gray-900"
          />
          <button
            onClick={() => { setOrdering(o => o === '-data_criacao' ? 'data_criacao' : '-data_criacao'); setPage(1); }}
            className="flex items-center gap-2 px-4 py-2 border border-gray-200 rounded-lg text-sm text-gray-600 hover:bg-gray-50 transition whitespace-nowrap"
          >
            Data criação
            {ordering === '-data_criacao' ? (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7"/></svg>
            ) : (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 15l7-7 7 7"/></svg>
            )}
          </button>
          <div className="text-sm text-gray-500 whitespace-nowrap">
            {count} inscri{count === 1 ? 'ção' : 'ções'}
          </div>
        </div>

        {/* List */}
        {loadingData ? (
          <div className="text-center py-16 text-gray-400">A carregar...</div>
        ) : agenciados.length === 0 ? (
          <div className="text-center py-16 text-gray-400">Nenhuma inscrição encontrada.</div>
        ) : (
          <>
            <div className="space-y-3">
              {agenciados.map(a => {
                const st = STATUS_LABEL[a.status] ?? STATUS_LABEL.draft;
                return (
                  <div key={a.id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 flex items-center gap-4">
                    {/* Avatar */}
                    <div className="w-14 h-14 rounded-full bg-brand-100 flex-shrink-0 overflow-hidden">
                      {a.foto_perfil
                        ? <img src={photoUrl(a.foto_perfil)!} alt="" className="w-full h-full object-cover" />
                        : <div className="w-full h-full flex items-center justify-center text-brand-600 font-bold text-lg">{(a.nome_artistico || a.nome_completo || '?')[0].toUpperCase()}</div>
                      }
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <a
                          href={`/dashboard/agenciados/${a.id}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-bold text-gray-900 text-lg truncate hover:text-brand-600 hover:underline"
                        >
                          {a.nome_artistico || a.nome_completo}
                        </a>
                        <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${st.cls}`}>{st.label}</span>
                      </div>
                      <p className="text-sm text-gray-500 truncate">{a.email} {a.telemovel ? `· ${a.telemovel}` : ''}</p>
                      <p className="text-xs text-gray-400 mt-0.5">Criado em: {fmtDate(a.data_criacao)}</p>
                    </div>

                    {/* Actions */}
                    <div className="flex gap-2 flex-shrink-0">
                      <Link
                        href={`/dashboard/inscricoes/${a.id}/fotos`}
                        className="bg-brand-600 text-white px-4 py-2 rounded-lg text-sm font-medium hover:bg-brand-700 transition whitespace-nowrap"
                      >
                        Gestão Fotos
                      </Link>
                      <Link
                        href={`/dashboard/inscricoes/${a.id}/gestao`}
                        className="bg-white border border-brand-600 text-brand-600 px-4 py-2 rounded-lg text-sm font-medium hover:bg-brand-50 transition whitespace-nowrap"
                      >
                        Gestão Inscrição
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 mt-8">
                <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                  className="px-4 py-2 rounded-lg border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed">
                  ← Anterior
                </button>
                <span className="text-sm text-gray-600">Página {page} de {totalPages}</span>
                <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
                  className="px-4 py-2 rounded-lg border border-gray-200 text-sm text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed">
                  Seguinte →
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
