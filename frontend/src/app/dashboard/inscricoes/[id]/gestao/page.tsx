'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter, useParams } from 'next/navigation';
import { agenciadosAPI, MEDIA_BASE } from '@/lib/api';
import Link from 'next/link';

interface Agenciado {
  nome_completo: string;
  nome_artistico?: string;
  email: string;
  status: string;
  foto_perfil?: string | null;
  composite?: string | null;
  data_inscricao?: string | null;
  foto_rosto_sorriso?: string | null;
  foto_corpo_inteiro?: string | null;
  foto_rosto_serio?: string | null;
  foto_dia_a_dia_1?: string | null;
  foto_dia_a_dia_2?: string | null;
  foto_dia_a_dia_3?: string | null;
  foto_dia_a_dia_4?: string | null;
  foto_dia_a_dia_5?: string | null;
  foto1_validada?: boolean;
  foto2_validada?: boolean;
  foto3_validada?: boolean;
  foto4_validada?: boolean;
  foto5_validada?: boolean;
  foto6_validada?: boolean;
  foto7_validada?: boolean;
  foto8_validada?: boolean;
  [key: string]: string | boolean | number | null | undefined;
}

function photoUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('//')) return `https:${url}`;
  if (url.startsWith('/')) return `${MEDIA_BASE}${url}`;
  return url;
}

const FOTOS_VALIDACAO = [
  { key: 'foto_rosto_sorriso', validKey: 'foto1_validada', label: '1 - Foto de Rosto a Sorrir' },
  { key: 'foto_corpo_inteiro', validKey: 'foto2_validada', label: '2 - Foto de Corpo Inteiro' },
  { key: 'foto_rosto_serio',   validKey: 'foto3_validada', label: '3 - Foto de Rosto Sério' },
  { key: 'foto_dia_a_dia_1',   validKey: 'foto4_validada', label: '4 - Foto do Dia a Dia' },
  { key: 'foto_dia_a_dia_2',   validKey: 'foto5_validada', label: '5 - Foto do Dia a Dia' },
  { key: 'foto_dia_a_dia_3',   validKey: 'foto6_validada', label: '6 - Foto do Dia a Dia' },
  { key: 'foto_dia_a_dia_4',   validKey: 'foto7_validada', label: '7 - Foto do Dia a Dia' },
  { key: 'foto_dia_a_dia_5',   validKey: 'foto8_validada', label: '8 - Foto do Dia a Dia' },
];

const STATUS_OPTIONS = [
  { value: 'pending',  label: 'Pendente',  cls: 'bg-yellow-100 text-yellow-800 border-yellow-300' },
  { value: 'approved', label: 'Aprovado',  cls: 'bg-green-100  text-green-800  border-green-300'  },
  { value: 'rejected', label: 'Rejeitado', cls: 'bg-red-100    text-red-800    border-red-300'    },
];

export default function GestaoInscricaoPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [agenciado, setAgenciado] = useState<Agenciado | null>(null);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => { if (!loading && !user) router.push('/login'); }, [user, loading, router]);

  useEffect(() => {
    if (user && id) agenciadosAPI.getById(id).then(setAgenciado).catch(() => {});
  }, [user, id]);

  const showMsg = (type: 'ok' | 'err', text: string) => {
    setMsg({ type, text });
    setTimeout(() => setMsg(null), 3000);
  };

  const toggleFotoValidada = async (validKey: string, current: boolean) => {
    const novoValor = !current;
    setAgenciado((prev) => prev ? { ...prev, [validKey]: novoValor } : prev);
    try {
      await agenciadosAPI.patch(id, { [validKey]: novoValor });
    } catch {
      setAgenciado((prev) => prev ? { ...prev, [validKey]: current } : prev);
      showMsg('err', 'Erro ao guardar.');
    }
  };

  const handleStatusChange = async (novoStatus: string) => {
    const anterior = agenciado?.status ?? '';
    setAgenciado((prev) => prev ? { ...prev, status: novoStatus } : prev);
    try {
      await agenciadosAPI.patch(id, { status: novoStatus });
      showMsg('ok', 'Estado atualizado.');
    } catch {
      setAgenciado((prev) => prev ? { ...prev, status: anterior } : prev);
      showMsg('err', 'Erro ao atualizar estado.');
    }
  };

  const aprovarTodasFotos = async () => {
    setSaving(true);
    const updates: Record<string, boolean> = {};
    FOTOS_VALIDACAO.forEach(f => { if (agenciado?.[f.key]) updates[f.validKey] = true; });
    setAgenciado((prev) => prev ? { ...prev, ...updates } : prev);
    try {
      await agenciadosAPI.patch(id, updates);
      showMsg('ok', 'Todas as fotos aprovadas.');
    } catch {
      showMsg('err', 'Erro ao aprovar fotos.');
    } finally { setSaving(false); }
  };

  if (loading || !user) return <div className="min-h-screen flex items-center justify-center"><div className="text-2xl">A carregar...</div></div>;
  if (!agenciado) return <div className="min-h-screen flex items-center justify-center"><div className="text-gray-500">A carregar...</div></div>;

  const fotosComImagem = FOTOS_VALIDACAO.filter(f => agenciado[f.key]);
  const fotosAprovadas = fotosComImagem.filter(f => agenciado[f.validKey]).length;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Navbar */}
      <nav className="bg-brand-600 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center space-x-2 text-sm">
              <Link href="/dashboard"><img src="/logo.jpg" alt="Estoril Models" className="h-10 object-contain" /></Link>
              <span className="text-white/40">/</span>
              <Link href="/dashboard/inscricoes" className="text-white/70 hover:text-white">Inscrições</Link>
              <span className="text-white/40">/</span>
              <span className="text-white font-medium">{agenciado.nome_artistico || agenciado.nome_completo}</span>
              <span className="text-white/40">/</span>
              <span className="text-white font-medium">Gestão Inscrição</span>
            </div>
            <div className="flex items-center gap-3">
              <Link href={`/dashboard/inscricoes/${id}/fotos`} className="bg-white text-brand-600 px-4 py-2 rounded-lg text-sm font-medium hover:bg-white/90 transition">
                Gestão Fotos
              </Link>
              <Link href="/dashboard/inscricoes" className="bg-white/20 text-white px-4 py-2 rounded-lg text-sm hover:bg-white/30 transition">
                ← Voltar
              </Link>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-5xl mx-auto px-4 py-8 space-y-6">
        {msg && (
          <div className={`px-4 py-3 rounded-lg text-sm font-medium ${msg.type === 'ok' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
            {msg.text}
          </div>
        )}

        {/* Header info */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6 flex items-center gap-5">
          <div className="w-16 h-16 rounded-full bg-brand-100 flex-shrink-0 overflow-hidden">
            {agenciado.foto_perfil
              ? <img src={photoUrl(agenciado.foto_perfil)!} alt="" className="w-full h-full object-cover" />
              : <div className="w-full h-full flex items-center justify-center text-brand-600 font-bold text-xl">{(agenciado.nome_artistico || agenciado.nome_completo || '?')[0].toUpperCase()}</div>
            }
          </div>
          <div className="flex-1">
            <h2 className="text-2xl font-bold text-gray-900">{agenciado.nome_artistico || agenciado.nome_completo}</h2>
            <p className="text-gray-500 text-sm">{agenciado.nome_completo} · {agenciado.email}</p>
            {agenciado.data_inscricao && (
              <p className="text-xs text-gray-400 mt-0.5">
                Inscrito em: {new Date(agenciado.data_inscricao).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
              </p>
            )}
          </div>
          <Link href={`/dashboard/agenciados/${id}`} className="text-sm text-brand-600 hover:underline whitespace-nowrap">
            Ver perfil completo →
          </Link>
        </div>

        {/* Foto de Perfil & Composite */}
        {(agenciado.foto_perfil || agenciado.composite) && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
            <h3 className="text-lg font-semibold text-gray-800 mb-4">Foto de Perfil & Composite</h3>
            <div className="grid grid-cols-2 gap-4">
              {agenciado.foto_perfil && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Foto de Perfil</p>
                  <img
                    src={photoUrl(agenciado.foto_perfil)!}
                    alt="Foto de Perfil"
                    className="w-full max-w-[200px] rounded-xl object-cover border border-gray-200 shadow-sm"
                  />
                </div>
              )}
              {agenciado.composite && (
                <div>
                  <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Composite</p>
                  <img
                    src={photoUrl(agenciado.composite)!}
                    alt="Composite"
                    className="w-full max-w-xs rounded-xl object-cover border border-gray-200 shadow-sm"
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {/* Estado da inscrição */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <h3 className="text-lg font-semibold text-gray-800 mb-4">Estado da Inscrição</h3>
          <div className="flex gap-3 flex-wrap">
            {STATUS_OPTIONS.map(opt => (
              <button
                key={opt.value}
                onClick={() => handleStatusChange(opt.value)}
                className={`px-5 py-2 rounded-lg border text-sm font-medium transition ${
                  agenciado.status === opt.value
                    ? `${opt.cls} ring-2 ring-offset-1 ring-current`
                    : 'bg-white border-gray-200 text-gray-600 hover:border-gray-300'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Validação de fotos */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-semibold text-gray-800">Validação de Fotos</h3>
              <p className="text-sm text-gray-500 mt-0.5">
                {fotosAprovadas} de {fotosComImagem.length} foto{fotosComImagem.length !== 1 ? 's' : ''} aprovada{fotosAprovadas !== 1 ? 's' : ''}
              </p>
            </div>
            {fotosComImagem.length > 0 && fotosAprovadas < fotosComImagem.length && (
              <button
                onClick={aprovarTodasFotos}
                disabled={saving}
                className="text-sm bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition disabled:opacity-50"
              >
                Aprovar todas
              </button>
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {FOTOS_VALIDACAO.map(({ key, validKey, label }) => {
              const url = photoUrl(agenciado[key] as string | null | undefined);
              const aprovada = !!agenciado[validKey];
              return (
                <div key={key} className={`rounded-xl border-2 overflow-hidden transition ${aprovada ? 'border-green-400' : url ? 'border-gray-200' : 'border-dashed border-gray-200 opacity-50'}`}>
                  {/* Photo */}
                  <div className="aspect-[3/4] bg-gray-100 relative">
                    {url ? (
                      <img src={url} alt={label} className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-gray-300">
                        <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                        </svg>
                      </div>
                    )}
                    {aprovada && (
                      <div className="absolute top-2 right-2 w-6 h-6 bg-green-500 rounded-full flex items-center justify-center shadow">
                        <svg className="w-3.5 h-3.5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                        </svg>
                      </div>
                    )}
                  </div>
                  {/* Label + toggle */}
                  <div className="p-2 flex flex-col gap-1.5">
                    <p className="text-xs text-gray-600 font-medium leading-tight">{label}</p>
                    {url && (
                      <button
                        onClick={() => toggleFotoValidada(validKey, aprovada)}
                        className={`w-full text-xs py-1.5 rounded-lg font-medium transition ${
                          aprovada
                            ? 'bg-green-50 text-green-700 hover:bg-red-50 hover:text-red-600'
                            : 'bg-gray-100 text-gray-600 hover:bg-green-50 hover:text-green-700'
                        }`}
                      >
                        {aprovada ? '✓ Aprovada' : 'Aprovar'}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
