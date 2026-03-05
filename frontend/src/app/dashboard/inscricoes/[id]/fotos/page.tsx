'use client';

import { useEffect, useRef, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter, useParams } from 'next/navigation';
import { agenciadosAPI, MEDIA_BASE } from '@/lib/api';
import Link from 'next/link';

interface Agenciado {
  nome_completo: string;
  nome_artistico?: string;
  foto_perfil?: string | null;
  composite?: string | null;
  foto_rosto_sorriso?: string | null;
  foto_corpo_inteiro?: string | null;
  foto_rosto_serio?: string | null;
  foto_dia_a_dia_1?: string | null;
  foto_dia_a_dia_2?: string | null;
  foto_dia_a_dia_3?: string | null;
  foto_dia_a_dia_4?: string | null;
  foto_dia_a_dia_5?: string | null;
  [key: string]: string | boolean | number | null | undefined;
}

function photoUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  if (url.startsWith('//')) return `https:${url}`;
  if (url.startsWith('/')) return `${MEDIA_BASE}${url}`;
  return url;
}

const FOTOS_ESPECIAIS = [
  { key: 'foto_perfil', label: 'Foto de Perfil', wrapClass: 'w-52 flex-shrink-0' },
  { key: 'composite',   label: 'Composite',      wrapClass: 'flex-1' },
];

const FOTOS = [
  { key: 'foto_rosto_sorriso',  label: '1 - Foto de Rosto a Sorrir' },
  { key: 'foto_corpo_inteiro',  label: '2 - Foto de Corpo Inteiro' },
  { key: 'foto_rosto_serio',    label: '3 - Foto de Rosto Sério' },
  { key: 'foto_dia_a_dia_1',    label: '4 - Foto do Dia a Dia' },
  { key: 'foto_dia_a_dia_2',    label: '5 - Foto do Dia a Dia' },
  { key: 'foto_dia_a_dia_3',    label: '6 - Foto do Dia a Dia' },
  { key: 'foto_dia_a_dia_4',    label: '7 - Foto do Dia a Dia' },
  { key: 'foto_dia_a_dia_5',    label: '8 - Foto do Dia a Dia' },
];

export default function GestaoFotosPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const id = params.id as string;

  const [agenciado, setAgenciado] = useState<Agenciado | null>(null);
  const [saving, setSaving] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => { if (!loading && !user) router.push('/login'); }, [user, loading, router]);

  useEffect(() => {
    if (user && id) agenciadosAPI.getById(id).then(setAgenciado).catch(() => {});
  }, [user, id]);

  const showMsg = (type: 'ok' | 'err', text: string) => {
    setMsg({ type, text });
    setTimeout(() => setMsg(null), 3000);
  };

  const handleRemove = async (key: string) => {
    if (!confirm('Remover esta foto?')) return;
    setSaving(key);
    try {
      const fd = new FormData();
      fd.append(key, '');   // enviar string vazia limpa o campo ImageField via DRF
      await agenciadosAPI.patchForm(id, fd);
      setAgenciado((prev) => prev ? { ...prev, [key]: null } : prev);
      showMsg('ok', 'Foto removida.');
    } catch { showMsg('err', 'Erro ao remover foto.'); }
    finally { setSaving(null); }
  };

  const handleUpload = async (key: string, file: File) => {
    if (file.size > 5 * 1024 * 1024) { showMsg('err', 'Máximo 5MB.'); return; }
    setSaving(key);
    try {
      const fd = new FormData();
      fd.append(key, file);
      const updated = await agenciadosAPI.patchForm(id, fd);
      setAgenciado((prev) => prev ? { ...prev, [key]: updated[key] } : prev);
      showMsg('ok', 'Foto atualizada.');
    } catch { showMsg('err', 'Erro ao guardar foto.'); }
    finally { setSaving(null); }
  };

  if (loading || !user) return <div className="min-h-screen flex items-center justify-center"><div className="text-2xl">A carregar...</div></div>;
  if (!agenciado) return <div className="min-h-screen flex items-center justify-center"><div className="text-gray-500">A carregar...</div></div>;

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
              <span className="text-white font-medium">Gestão Fotos</span>
            </div>
            <div className="flex items-center gap-3">
              <Link href={`/dashboard/inscricoes/${id}/gestao`} className="bg-white text-brand-600 px-4 py-2 rounded-lg text-sm font-medium hover:bg-white/90 transition">
                Gestão Inscrição
              </Link>
              <Link href="/dashboard/inscricoes" className="bg-white/20 text-white px-4 py-2 rounded-lg text-sm hover:bg-white/30 transition">
                ← Voltar
              </Link>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-4 py-8">
        {msg && (
          <div className={`mb-6 px-4 py-3 rounded-lg text-sm font-medium ${msg.type === 'ok' ? 'bg-green-50 text-green-700 border border-green-200' : 'bg-red-50 text-red-700 border border-red-200'}`}>
            {msg.text}
          </div>
        )}

        <h2 className="text-2xl font-bold text-gray-800 mb-6">
          Fotos de <span className="text-brand-600">{agenciado.nome_artistico || agenciado.nome_completo}</span>
        </h2>

        {/* Foto de Perfil & Composite */}
        <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Foto de Perfil & Composite</h3>
        <div className="flex gap-4 mb-8 h-80 max-w-2xl">
          {FOTOS_ESPECIAIS.map(({ key, label, wrapClass }) => {
            const url = photoUrl(agenciado[key] as string | null | undefined);
            const isSaving = saving === key;
            return (
              <div key={key} className={wrapClass}>
                <PhotoCard
                  label={label}
                  url={url}
                  saving={isSaving}
                  flexible
                  onRemove={() => handleRemove(key)}
                  onUpload={file => handleUpload(key, file)}
                />
              </div>
            );
          })}
        </div>

        <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Fotos de Inscrição</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {FOTOS.map(({ key, label }) => {
            const url = photoUrl(agenciado[key] as string | null | undefined);
            const isSaving = saving === key;
            return (
              <PhotoCard
                key={key}
                label={label}
                url={url}
                saving={isSaving}
                onRemove={() => handleRemove(key)}
                onUpload={file => handleUpload(key, file)}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
}

function PhotoCard({ label, url, saving, aspect = 'aspect-[3/4]', flexible = false, onRemove, onUpload }: {
  label: string;
  url: string | null;
  saving: boolean;
  aspect?: string;
  flexible?: boolean;
  onRemove: () => void;
  onUpload: (f: File) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className={`bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden flex flex-col ${flexible ? 'h-full' : ''}`}>
      {/* Image area */}
      <div className={`${flexible ? 'flex-1' : aspect} bg-gray-100 relative flex items-center justify-center`}>
        {url ? (
          <img src={url} alt={label} className="w-full h-full object-cover" />
        ) : (
          <div className="flex flex-col items-center gap-2 text-gray-400">
            <svg className="w-10 h-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
            </svg>
            <span className="text-xs">Sem foto</span>
          </div>
        )}
        {saving && (
          <div className="absolute inset-0 bg-white/70 flex items-center justify-center">
            <div className="w-8 h-8 border-4 border-brand-600 border-t-transparent rounded-full animate-spin" />
          </div>
        )}
      </div>

      {/* Label + actions */}
      <div className="p-3 flex flex-col gap-2">
        <p className="text-xs font-semibold text-gray-600">{label}</p>
        <div className="flex gap-2">
          <button
            onClick={() => inputRef.current?.click()}
            disabled={saving}
            className="flex-1 text-xs py-1.5 rounded-lg bg-brand-600 text-white hover:bg-brand-700 transition disabled:opacity-50"
          >
            {url ? 'Substituir' : 'Adicionar'}
          </button>
          {url && (
            <button
              onClick={onRemove}
              disabled={saving}
              className="text-xs py-1.5 px-3 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition disabled:opacity-50"
            >
              Remover
            </button>
          )}
        </div>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={e => { const f = e.target.files?.[0]; if (f) { onUpload(f); e.target.value = ''; } }}
        />
      </div>
    </div>
  );
}
