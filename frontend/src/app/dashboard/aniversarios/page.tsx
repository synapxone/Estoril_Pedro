'use client';

import { useEffect, useState } from 'react';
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
  data_nascimento: string | null;
  idade: number | null;
  foto_perfil: string | null;
}

export default function AniversariosPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const [lista, setLista] = useState<Agenciado[]>([]);
  const [loadingData, setLoadingData] = useState(true);

  useEffect(() => { if (!loading && !user) router.push('/login'); }, [user, loading, router]);

  useEffect(() => {
    if (!user) return;
    agenciadosAPI.getAniversarios()
      .then(setLista)
      .catch(() => {})
      .finally(() => setLoadingData(false));
  }, [user]);

  const hoje = new Date();
  const diaLabel = hoje.toLocaleDateString('pt-PT', { day: 'numeric', month: 'long' });

  if (loading || !user) return (
    <div className="min-h-screen flex items-center justify-center">
      <div className="text-2xl">A carregar...</div>
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Navbar */}
      <nav className="bg-brand-600 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-3">
              <Link href="/dashboard">
                <img src="/logo.jpg" alt="Estoril Models" className="h-10 object-contain" />
              </Link>
              <span className="text-white/40">/</span>
              <span className="text-white font-medium">Aniversários</span>
            </div>
            <Link
              href="/dashboard"
              className="text-white/80 hover:text-white text-sm flex items-center gap-1 transition"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              Voltar
            </Link>
          </div>
        </div>
      </nav>

      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">

        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Aniversários de hoje</h1>
          <p className="text-gray-500 mt-1 capitalize">{diaLabel}</p>
        </div>

        {loadingData ? (
          <div className="text-center py-16 text-gray-400">A carregar...</div>
        ) : lista.length === 0 ? (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-12 text-center">
            <div className="text-5xl mb-4">🎂</div>
            <p className="text-gray-500 text-lg">Nenhum agenciado faz anos hoje.</p>
          </div>
        ) : (
          <>
            <p className="text-sm text-gray-500 mb-4">
              {lista.length} agenciado{lista.length !== 1 ? 's' : ''} faz{lista.length !== 1 ? 'em' : ''} anos hoje
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {lista.map(a => {
                const nome = a.nome_artistico || a.nome_completo || '?';
                const inicial = nome[0].toUpperCase();
                const dataNasc = a.data_nascimento
                  ? new Date(a.data_nascimento).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' })
                  : '—';

                return (
                  <div key={a.id} className="bg-white rounded-xl shadow-sm border border-gray-100 p-5 flex items-center gap-4">
                    {/* Avatar */}
                    <div className="w-16 h-16 rounded-full bg-brand-100 flex-shrink-0 overflow-hidden">
                      {a.foto_perfil
                        ? <img src={photoUrl(a.foto_perfil)!} alt="" className="w-full h-full object-cover" />
                        : <div className="w-full h-full flex items-center justify-center text-brand-600 font-bold text-xl">{inicial}</div>
                      }
                    </div>

                    {/* Info */}
                    <div className="flex-1 min-w-0">
                      <h3 className="font-bold text-gray-900 text-base truncate">{nome}</h3>
                      <p className="text-sm text-gray-500 mt-0.5">Nascido a: {dataNasc}</p>
                      {a.idade !== null && (
                        <span className="inline-block mt-1 text-xs font-semibold bg-brand-100 text-brand-700 px-2 py-0.5 rounded-full">
                          {a.idade} anos hoje
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
