'use client';

import { useEffect, useState, useCallback } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { websiteAPI } from '@/lib/api';
import DashboardNavbar from '@/components/DashboardNavbar';

// ─── Types ──────────────────────────────────────────────────────────────────

interface ImagemProjeto {
  id: number;
  url: string | null;
  imagem: string | null;
  imagem_url: string | null;
  legenda: string;
  imagem_principal: boolean;
  ordem: number;
}

interface Projeto {
  id: number;
  nome: string;
  descricao: string;
  tipo: string;
  universo: string;
  em_destaque: boolean;
  na_galeria: boolean;
  ativo: boolean;
  ordem_destaque: number | null;
  thumbnail_url: string | null;
  num_imagens: number;
  imagens: ImagemProjeto[];
  criado_em: string;
  atualizado_em: string;
}

interface Mensagem {
  id: number;
  nome: string;
  email: string;
  telefone: string;
  assunto: string;
  mensagem: string;
  estado: string;
  recebida_em: string;
  lida_em: string | null;
  lida_por: number | null;
  lida_por_nome: string | null;
  ip_origem: string | null;
}

// ─── Constants ──────────────────────────────────────────────────────────────

const TIPO_LABELS: Record<string, string> = {
  publicidade: 'Publicidade',
  novela: 'Novela',
  filme: 'Filme',
  serie: 'Série',
  videoclipe: 'Videoclipe',
  evento: 'Evento',
  outro: 'Outro',
};

const UNIVERSO_LABELS: Record<string, string> = {
  nacional: 'Nacional',
  internacional: 'Internacional',
  mundial: 'Mundial',
};

const TIPO_BADGES: Record<string, string> = {
  publicidade: 'bg-blue-100 text-blue-800',
  novela: 'bg-purple-100 text-purple-800',
  filme: 'bg-red-100 text-red-800',
  serie: 'bg-orange-100 text-orange-800',
  videoclipe: 'bg-pink-100 text-pink-800',
  evento: 'bg-teal-100 text-teal-800',
  outro: 'bg-gray-100 text-gray-700',
};

const ESTADO_LABELS: Record<string, string> = {
  nao_lida: 'Não Lida',
  lida: 'Lida',
  respondida: 'Respondida',
  arquivada: 'Arquivada',
};

const ESTADO_BADGES: Record<string, string> = {
  nao_lida: 'bg-red-100 text-red-800',
  lida: 'bg-blue-100 text-blue-800',
  respondida: 'bg-green-100 text-green-800',
  arquivada: 'bg-gray-100 text-gray-700',
};

function fmtDate(d: string) {
  return new Date(d).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit', year: 'numeric' });
}

function fmtDateTime(d: string) {
  return new Date(d).toLocaleString('pt-PT', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

// ─── Main Component ─────────────────────────────────────────────────────────

export default function WebsitePage() {
  const { user, logout, loading } = useAuth();
  const router = useRouter();
  const [tab, setTab] = useState<'projetos' | 'mensagens'>('projetos');

  useEffect(() => {
    if (!loading && !user) router.push('/login');
  }, [user, loading, router]);

  if (loading || !user) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-2xl">A carregar...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <DashboardNavbar
        userName={user.user?.first_name || user.user?.username}
        onLogout={logout}
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <Link
            href="/dashboard"
            className="inline-flex items-center text-sm text-gray-500 hover:text-gray-700 mb-3"
          >
            ← Voltar ao Dashboard
          </Link>
          <h2 className="text-3xl font-bold text-gray-800">Gestão Website</h2>
          <p className="text-gray-600 mt-1">Gerir conteúdo do site e mensagens de contacto</p>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-gray-200 mb-6">
          <button
            onClick={() => setTab('projetos')}
            className={`px-5 py-3 text-sm font-medium border-b-2 transition ${
              tab === 'projetos'
                ? 'border-brand-500 text-brand-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            Projetos
          </button>
          <button
            onClick={() => setTab('mensagens')}
            className={`px-5 py-3 text-sm font-medium border-b-2 transition ${
              tab === 'mensagens'
                ? 'border-brand-500 text-brand-600'
                : 'border-transparent text-gray-500 hover:text-gray-700'
            }`}
          >
            Mensagens
          </button>
        </div>

        {tab === 'projetos' && <ProjetosTab />}
        {tab === 'mensagens' && <MensagensTab />}
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
//  PROJETOS TAB
// ═══════════════════════════════════════════════════════════════════

function ProjetosTab() {
  const [projetos, setProjetos] = useState<Projeto[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [search, setSearch] = useState('');
  const [filtro, setFiltro] = useState<'todos' | 'destaque' | 'galeria'>('todos');
  const [filtroTipo, setFiltroTipo] = useState('');
  const [filtroUniverso, setFiltroUniverso] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingProjeto, setEditingProjeto] = useState<Projeto | null>(null);

  const loadProjetos = useCallback(async () => {
    setLoadingData(true);
    try {
      const params: Record<string, unknown> = {};
      if (search) params.search = search;
      if (filtro === 'destaque') params.em_destaque = true;
      if (filtro === 'galeria') params.na_galeria = true;
      if (filtroTipo) params.tipo = filtroTipo;
      if (filtroUniverso) params.universo = filtroUniverso;
      const data = await websiteAPI.getProjetos(params);
      setProjetos(Array.isArray(data) ? data : data.results || []);
    } catch (err) {
      console.error('Erro ao carregar projetos:', err);
    } finally {
      setLoadingData(false);
    }
  }, [search, filtro, filtroTipo, filtroUniverso]);

  useEffect(() => { loadProjetos(); }, [loadProjetos]);

  const handleToggleDestaque = async (id: number) => {
    try {
      await websiteAPI.toggleDestaque(id);
      loadProjetos();
    } catch (err: unknown) {
      const error = err as { response?: { data?: { detail?: string } } };
      alert(error.response?.data?.detail || 'Erro ao alterar destaque');
    }
  };

  const handleToggleGaleria = async (id: number) => {
    try {
      await websiteAPI.toggleGaleria(id);
      loadProjetos();
    } catch {
      alert('Erro ao alterar galeria');
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Tem a certeza que pretende eliminar este projeto?')) return;
    try {
      await websiteAPI.deleteProjeto(id);
      loadProjetos();
    } catch {
      alert('Erro ao eliminar projeto');
    }
  };

  const destaqueCount = projetos.filter(p => p.em_destaque).length;
  const galeriaCount = projetos.filter(p => p.na_galeria).length;

  return (
    <div>
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <h3 className="text-xl font-bold text-gray-800">Projetos do Site</h3>
          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-yellow-100 text-yellow-800">
            {destaqueCount}/8 Destaque
          </span>
          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
            {galeriaCount} Galeria
          </span>
        </div>
        <button
          onClick={() => { setEditingProjeto(null); setShowModal(true); }}
          className="px-4 py-2 bg-brand-500 text-white rounded-lg hover:bg-brand-600 transition text-sm font-medium"
        >
          + Novo Projeto
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="flex gap-2">
          {(['todos', 'destaque', 'galeria'] as const).map(f => (
            <button
              key={f}
              onClick={() => setFiltro(f)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
                filtro === f
                  ? 'bg-brand-500 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {f === 'todos' ? 'Todos' : f === 'destaque' ? 'Em Destaque' : 'Na Galeria'}
            </button>
          ))}
        </div>
        <select
          value={filtroTipo}
          onChange={e => setFiltroTipo(e.target.value)}
          className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm"
        >
          <option value="">Tipo: Todos</option>
          {Object.entries(TIPO_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <select
          value={filtroUniverso}
          onChange={e => setFiltroUniverso(e.target.value)}
          className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm"
        >
          <option value="">Universo: Todos</option>
          {Object.entries(UNIVERSO_LABELS).map(([k, v]) => (
            <option key={k} value={k}>{v}</option>
          ))}
        </select>
        <input
          type="text"
          placeholder="Pesquisar..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm flex-1"
        />
      </div>

      {/* Grid */}
      {loadingData ? (
        <div className="text-center py-12 text-gray-500">A carregar projetos...</div>
      ) : projetos.length === 0 ? (
        <div className="text-center py-12 text-gray-500">Nenhum projeto encontrado.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {projetos.map(p => (
            <div key={p.id} className="bg-white rounded-lg shadow-md overflow-hidden hover:shadow-lg transition">
              {/* Thumbnail */}
              <div className="relative h-48 bg-gray-200">
                {p.thumbnail_url ? (
                  <img src={p.thumbnail_url} alt={p.nome} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-gray-400">
                    <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                )}
                {/* Badges */}
                <div className="absolute top-2 left-2 flex gap-1">
                  {p.em_destaque && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-yellow-400 text-yellow-900">DESTAQUE</span>
                  )}
                  {p.na_galeria && (
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-green-400 text-green-900">GALERIA</span>
                  )}
                </div>
                {!p.ativo && (
                  <div className="absolute top-2 right-2">
                    <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-red-400 text-white">INATIVO</span>
                  </div>
                )}
              </div>

              {/* Info */}
              <div className="p-4">
                <h4 className="font-bold text-gray-800 mb-1 truncate">{p.nome}</h4>
                <div className="flex items-center gap-2 mb-2">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${TIPO_BADGES[p.tipo] || 'bg-gray-100 text-gray-700'}`}>
                    {TIPO_LABELS[p.tipo] || p.tipo}
                  </span>
                  <span className="text-[10px] text-gray-400 uppercase">{UNIVERSO_LABELS[p.universo] || p.universo}</span>
                </div>
                <div className="flex items-center justify-between text-xs text-gray-500">
                  <span>{p.num_imagens || 0} imagens</span>
                  <span>{fmtDate(p.criado_em)}</span>
                </div>

                {/* Actions */}
                <div className="flex items-center gap-2 mt-3 pt-3 border-t border-gray-100">
                  <button
                    onClick={() => handleToggleDestaque(p.id)}
                    title={p.em_destaque ? 'Remover destaque' : 'Colocar em destaque'}
                    className={`p-1.5 rounded transition ${p.em_destaque ? 'text-yellow-600 bg-yellow-50 hover:bg-yellow-100' : 'text-gray-400 hover:text-yellow-600 hover:bg-yellow-50'}`}
                  >
                    <svg className="w-4 h-4" fill={p.em_destaque ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
                    </svg>
                  </button>
                  <button
                    onClick={() => handleToggleGaleria(p.id)}
                    title={p.na_galeria ? 'Remover da galeria' : 'Adicionar à galeria'}
                    className={`p-1.5 rounded transition ${p.na_galeria ? 'text-green-600 bg-green-50 hover:bg-green-100' : 'text-gray-400 hover:text-green-600 hover:bg-green-50'}`}
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </button>
                  <div className="flex-1" />
                  <button
                    onClick={() => { setEditingProjeto(p as Projeto); setShowModal(true); }}
                    className="px-3 py-1 text-xs text-brand-600 hover:bg-brand-50 rounded transition"
                  >
                    Editar
                  </button>
                  <button
                    onClick={() => handleDelete(p.id)}
                    className="px-3 py-1 text-xs text-red-600 hover:bg-red-50 rounded transition"
                  >
                    Eliminar
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal */}
      {showModal && (
        <ProjetoModal
          projeto={editingProjeto}
          onClose={() => { setShowModal(false); setEditingProjeto(null); }}
          onSaved={() => { setShowModal(false); setEditingProjeto(null); loadProjetos(); }}
        />
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
//  PROJETO MODAL
// ═══════════════════════════════════════════════════════════════════

function ProjetoModal({
  projeto,
  onClose,
  onSaved,
}: {
  projeto: Projeto | null;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [form, setForm] = useState({
    nome: projeto?.nome || '',
    descricao: projeto?.descricao || '',
    tipo: projeto?.tipo || 'publicidade',
    universo: projeto?.universo || 'nacional',
    em_destaque: projeto?.em_destaque || false,
    na_galeria: projeto?.na_galeria || false,
    ativo: projeto?.ativo ?? true,
    ordem_destaque: projeto?.ordem_destaque ?? null as number | null,
  });
  const [imagens, setImagens] = useState<ImagemProjeto[]>(projeto?.imagens || []);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [modalTab, setModalTab] = useState<'info' | 'visibilidade' | 'imagens'>('info');

  const isEdit = !!projeto;

  const handleSave = async () => {
    if (!form.nome.trim()) { alert('O nome é obrigatório.'); return; }
    setSaving(true);
    try {
      if (isEdit) {
        await websiteAPI.updateProjeto(projeto!.id, form);
      } else {
        await websiteAPI.createProjeto(form);
      }
      onSaved();
    } catch (err: unknown) {
      const error = err as { response?: { data?: Record<string, string[]> } };
      const data = error.response?.data;
      if (data) {
        const msgs = Object.values(data).flat().join('\n');
        alert(msgs);
      } else {
        alert('Erro ao guardar projeto.');
      }
    } finally {
      setSaving(false);
    }
  };

  const handleUpload = async (files: FileList) => {
    if (!isEdit) return;
    setUploading(true);
    try {
      for (let i = 0; i < files.length; i++) {
        const fd = new FormData();
        fd.append('imagem', files[i]);
        await websiteAPI.uploadImagem(projeto!.id, fd);
      }
      // Reload images
      const detail = await websiteAPI.getProjetoById(projeto!.id);
      setImagens(detail.imagens || []);
    } catch {
      alert('Erro ao fazer upload.');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteImagem = async (imgId: number) => {
    if (!isEdit) return;
    try {
      await websiteAPI.deleteImagem(projeto!.id, imgId);
      setImagens(prev => prev.filter(i => i.id !== imgId));
    } catch {
      alert('Erro ao eliminar imagem.');
    }
  };

  const handleSetPrincipal = async (imgId: number) => {
    if (!isEdit) return;
    try {
      await websiteAPI.updateImagem(projeto!.id, { imagem_id: imgId, imagem_principal: true });
      setImagens(prev => prev.map(i => ({ ...i, imagem_principal: i.id === imgId })));
    } catch {
      alert('Erro ao definir imagem principal.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={onClose}>
      <div
        className="bg-white rounded-lg shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b">
          <h3 className="text-lg font-bold text-gray-800">
            {isEdit ? 'Editar Projeto' : 'Novo Projeto'}
          </h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl">&times;</button>
        </div>

        {/* Modal Tabs */}
        <div className="flex border-b px-5">
          {(['info', 'visibilidade', ...(isEdit ? ['imagens'] : [])] as const).map(t => (
            <button
              key={t}
              onClick={() => setModalTab(t as typeof modalTab)}
              className={`px-4 py-2.5 text-sm font-medium border-b-2 transition ${
                modalTab === t
                  ? 'border-brand-500 text-brand-600'
                  : 'border-transparent text-gray-500'
              }`}
            >
              {t === 'info' ? 'Informação' : t === 'visibilidade' ? 'Visibilidade' : 'Imagens'}
            </button>
          ))}
        </div>

        <div className="p-5 space-y-4">
          {/* Info Tab */}
          {modalTab === 'info' && (
            <>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Nome *</label>
                <input
                  type="text"
                  value={form.nome}
                  onChange={e => setForm(f => ({ ...f, nome: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-brand-500"
                  placeholder="Nome do projeto"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Descrição</label>
                <textarea
                  value={form.descricao}
                  onChange={e => setForm(f => ({ ...f, descricao: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm focus:ring-2 focus:ring-brand-500 min-h-[80px]"
                  placeholder="Descrição do projeto..."
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Tipo</label>
                  <select
                    value={form.tipo}
                    onChange={e => setForm(f => ({ ...f, tipo: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
                  >
                    {Object.entries(TIPO_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Universo</label>
                  <select
                    value={form.universo}
                    onChange={e => setForm(f => ({ ...f, universo: e.target.value }))}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
                  >
                    {Object.entries(UNIVERSO_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          )}

          {/* Visibilidade Tab */}
          {modalTab === 'visibilidade' && (
            <>
              <div className="space-y-3">
                <label className="flex items-center gap-3 p-3 border rounded-lg cursor-pointer hover:bg-gray-50">
                  <input
                    type="checkbox"
                    checked={form.ativo}
                    onChange={e => setForm(f => ({ ...f, ativo: e.target.checked }))}
                    className="rounded"
                  />
                  <div>
                    <p className="text-sm font-medium">Ativo</p>
                    <p className="text-xs text-gray-500">Projeto visível no site</p>
                  </div>
                </label>
                <label className="flex items-center gap-3 p-3 border rounded-lg cursor-pointer hover:bg-gray-50">
                  <input
                    type="checkbox"
                    checked={form.em_destaque}
                    onChange={e => setForm(f => ({ ...f, em_destaque: e.target.checked }))}
                    className="rounded"
                  />
                  <div>
                    <p className="text-sm font-medium">Em Destaque</p>
                    <p className="text-xs text-gray-500">Aparece na secção &quot;Conteúdo em Destaque&quot; (max 8)</p>
                  </div>
                </label>
                <label className="flex items-center gap-3 p-3 border rounded-lg cursor-pointer hover:bg-gray-50">
                  <input
                    type="checkbox"
                    checked={form.na_galeria}
                    onChange={e => setForm(f => ({ ...f, na_galeria: e.target.checked }))}
                    className="rounded"
                  />
                  <div>
                    <p className="text-sm font-medium">Na Galeria</p>
                    <p className="text-xs text-gray-500">Aparece na secção &quot;Galeria&quot;</p>
                  </div>
                </label>
              </div>
              {form.em_destaque && (
                <div>
                  <label className="block text-xs font-semibold text-gray-500 uppercase mb-1">Ordem no Destaque</label>
                  <input
                    type="number"
                    min={1}
                    max={8}
                    value={form.ordem_destaque ?? ''}
                    onChange={e => setForm(f => ({ ...f, ordem_destaque: e.target.value ? Number(e.target.value) : null }))}
                    className="w-full px-3 py-2 border border-gray-200 rounded-lg text-sm"
                    placeholder="Posição (1-8)"
                  />
                </div>
              )}
            </>
          )}

          {/* Imagens Tab */}
          {modalTab === 'imagens' && isEdit && (
            <>
              <div className="flex items-center gap-3 mb-3">
                <label className="px-4 py-2 bg-brand-500 text-white rounded-lg hover:bg-brand-600 transition text-sm font-medium cursor-pointer">
                  {uploading ? 'A enviar...' : 'Upload Imagens'}
                  <input
                    type="file"
                    multiple
                    accept="image/*"
                    className="hidden"
                    disabled={uploading}
                    onChange={e => e.target.files && handleUpload(e.target.files)}
                  />
                </label>
                <span className="text-xs text-gray-500">{imagens.length} imagens</span>
              </div>

              {imagens.length === 0 ? (
                <p className="text-center py-8 text-gray-400">Sem imagens. Faça upload para adicionar.</p>
              ) : (
                <div className="grid grid-cols-3 gap-3">
                  {imagens.map(img => (
                    <div key={img.id} className="relative group border rounded-lg overflow-hidden">
                      <img
                        src={img.url || ''}
                        alt={img.legenda || ''}
                        className="w-full h-28 object-cover"
                      />
                      {img.imagem_principal && (
                        <div className="absolute top-1 left-1">
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-yellow-400 text-yellow-900">PRINCIPAL</span>
                        </div>
                      )}
                      <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition flex items-center justify-center gap-2">
                        {!img.imagem_principal && (
                          <button
                            onClick={() => handleSetPrincipal(img.id)}
                            className="p-1.5 bg-white rounded text-xs font-medium text-yellow-700 hover:bg-yellow-50"
                            title="Definir como principal"
                          >
                            ★
                          </button>
                        )}
                        <button
                          onClick={() => handleDeleteImagem(img.id)}
                          className="p-1.5 bg-white rounded text-xs font-medium text-red-600 hover:bg-red-50"
                          title="Eliminar"
                        >
                          ✕
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-3 p-5 border-t">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm text-gray-600 hover:text-gray-800"
          >
            Cancelar
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="px-4 py-2 bg-brand-500 text-white rounded-lg hover:bg-brand-600 transition text-sm font-medium disabled:opacity-50"
          >
            {saving ? 'A guardar...' : isEdit ? 'Guardar' : 'Criar Projeto'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
//  MENSAGENS TAB
// ═══════════════════════════════════════════════════════════════════

function MensagensTab() {
  const [mensagens, setMensagens] = useState<Mensagem[]>([]);
  const [loadingData, setLoadingData] = useState(true);
  const [search, setSearch] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('');
  const [selectedMsg, setSelectedMsg] = useState<Mensagem | null>(null);

  const loadMensagens = useCallback(async () => {
    setLoadingData(true);
    try {
      const params: Record<string, unknown> = {};
      if (search) params.search = search;
      if (filtroEstado) params.estado = filtroEstado;
      const data = await websiteAPI.getMensagens(params);
      setMensagens(Array.isArray(data) ? data : data.results || []);
    } catch (err) {
      console.error('Erro ao carregar mensagens:', err);
    } finally {
      setLoadingData(false);
    }
  }, [search, filtroEstado]);

  useEffect(() => { loadMensagens(); }, [loadMensagens]);

  const naoLidas = mensagens.filter(m => m.estado === 'nao_lida').length;

  const handleOpenMsg = async (msg: Mensagem) => {
    setSelectedMsg(msg);
    if (msg.estado === 'nao_lida') {
      try {
        await websiteAPI.marcarLida(msg.id);
        setMensagens(prev => prev.map(m =>
          m.id === msg.id ? { ...m, estado: 'lida' } : m
        ));
      } catch { /* ignore */ }
    }
  };

  const handleChangeEstado = async (id: number, estado: string) => {
    try {
      const updated = await websiteAPI.updateMensagem(id, { estado });
      setMensagens(prev => prev.map(m => m.id === id ? { ...m, ...updated } : m));
      if (selectedMsg?.id === id) {
        setSelectedMsg(prev => prev ? { ...prev, ...updated } : null);
      }
    } catch {
      alert('Erro ao alterar estado.');
    }
  };

  return (
    <div className="relative">
      {/* Header */}
      <div className="flex items-center gap-3 mb-6">
        <h3 className="text-xl font-bold text-gray-800">Mensagens de Contacto</h3>
        {naoLidas > 0 && (
          <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-red-100 text-red-800">
            {naoLidas} não lidas
          </span>
        )}
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row gap-3 mb-6">
        <div className="flex gap-2">
          {[
            { value: '', label: 'Todas' },
            { value: 'nao_lida', label: 'Não Lidas' },
            { value: 'lida', label: 'Lidas' },
            { value: 'respondida', label: 'Respondidas' },
            { value: 'arquivada', label: 'Arquivadas' },
          ].map(f => (
            <button
              key={f.value}
              onClick={() => setFiltroEstado(f.value)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium transition ${
                filtroEstado === f.value
                  ? 'bg-brand-500 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <input
          type="text"
          placeholder="Pesquisar por nome, email ou assunto..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="px-3 py-1.5 border border-gray-200 rounded-lg text-sm flex-1"
        />
      </div>

      {/* Table */}
      {loadingData ? (
        <div className="text-center py-12 text-gray-500">A carregar mensagens...</div>
      ) : mensagens.length === 0 ? (
        <div className="text-center py-12 text-gray-500">Nenhuma mensagem encontrada.</div>
      ) : (
        <div className="bg-white rounded-lg shadow overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Estado</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Nome</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase hidden md:table-cell">Email</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase hidden lg:table-cell">Assunto</th>
                <th className="px-4 py-3 text-left text-xs font-semibold text-gray-500 uppercase">Recebida</th>
                <th className="px-4 py-3 text-right text-xs font-semibold text-gray-500 uppercase">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {mensagens.map(m => (
                <tr
                  key={m.id}
                  className={`hover:bg-gray-50 cursor-pointer transition ${m.estado === 'nao_lida' ? 'font-semibold' : ''}`}
                  onClick={() => handleOpenMsg(m)}
                >
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-medium ${ESTADO_BADGES[m.estado]}`}>
                      {ESTADO_LABELS[m.estado]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-800">{m.nome}</td>
                  <td className="px-4 py-3 text-gray-600 hidden md:table-cell">
                    <a href={`mailto:${m.email}`} className="text-brand-600 hover:underline" onClick={e => e.stopPropagation()}>
                      {m.email}
                    </a>
                  </td>
                  <td className="px-4 py-3 text-gray-600 hidden lg:table-cell truncate max-w-[200px]">{m.assunto}</td>
                  <td className="px-4 py-3 text-gray-500">{fmtDate(m.recebida_em)}</td>
                  <td className="px-4 py-3 text-right">
                    <button
                      onClick={e => { e.stopPropagation(); handleOpenMsg(m); }}
                      className="text-xs text-brand-600 hover:underline"
                    >
                      Ver
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Drawer */}
      {selectedMsg && (
        <MensagemDrawer
          mensagem={selectedMsg}
          onClose={() => setSelectedMsg(null)}
          onChangeEstado={handleChangeEstado}
        />
      )}
    </div>
  );
}

// ═══════════════════════════════════════════════════════════════════
//  MENSAGEM DRAWER
// ═══════════════════════════════════════════════════════════════════

function MensagemDrawer({
  mensagem,
  onClose,
  onChangeEstado,
}: {
  mensagem: Mensagem;
  onClose: () => void;
  onChangeEstado: (id: number, estado: string) => void;
}) {
  return (
    <div className="fixed inset-0 z-50 flex justify-end" onClick={onClose}>
      <div className="absolute inset-0 bg-black/30" />
      <div
        className="relative w-full max-w-lg bg-white shadow-2xl h-full overflow-y-auto animate-slide-in"
        onClick={e => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b sticky top-0 bg-white z-10">
          <h3 className="text-lg font-bold text-gray-800">Mensagem</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 text-xl">&times;</button>
        </div>

        <div className="p-5 space-y-5">
          {/* Estado */}
          <div className="flex items-center gap-2">
            <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${ESTADO_BADGES[mensagem.estado]}`}>
              {ESTADO_LABELS[mensagem.estado]}
            </span>
            <span className="text-xs text-gray-500">{fmtDateTime(mensagem.recebida_em)}</span>
          </div>

          {/* Details */}
          <div className="space-y-3">
            <div>
              <label className="text-[10px] font-semibold text-gray-400 uppercase">Nome</label>
              <p className="text-sm text-gray-800 font-medium">{mensagem.nome}</p>
            </div>
            <div>
              <label className="text-[10px] font-semibold text-gray-400 uppercase">Email</label>
              <p className="text-sm">
                <a href={`mailto:${mensagem.email}`} className="text-brand-600 hover:underline">{mensagem.email}</a>
              </p>
            </div>
            {mensagem.telefone && (
              <div>
                <label className="text-[10px] font-semibold text-gray-400 uppercase">Telefone</label>
                <p className="text-sm text-gray-800">{mensagem.telefone}</p>
              </div>
            )}
            <div>
              <label className="text-[10px] font-semibold text-gray-400 uppercase">Assunto</label>
              <p className="text-sm text-gray-800 font-medium">{mensagem.assunto}</p>
            </div>
            <div>
              <label className="text-[10px] font-semibold text-gray-400 uppercase">Mensagem</label>
              <p className="text-sm text-gray-800 whitespace-pre-wrap mt-1 p-3 bg-gray-50 rounded-lg">{mensagem.mensagem}</p>
            </div>
          </div>

          {mensagem.lida_por_nome && (
            <p className="text-xs text-gray-400">
              Lida por {mensagem.lida_por_nome} em {mensagem.lida_em ? fmtDateTime(mensagem.lida_em) : '-'}
            </p>
          )}

          {mensagem.ip_origem && (
            <p className="text-xs text-gray-400">IP: {mensagem.ip_origem}</p>
          )}

          {/* Actions */}
          <div className="flex flex-wrap gap-2 pt-3 border-t">
            {mensagem.estado !== 'respondida' && (
              <button
                onClick={() => onChangeEstado(mensagem.id, 'respondida')}
                className="px-3 py-1.5 text-xs font-medium bg-green-100 text-green-800 rounded-lg hover:bg-green-200 transition"
              >
                Marcar Respondida
              </button>
            )}
            {mensagem.estado !== 'arquivada' && (
              <button
                onClick={() => onChangeEstado(mensagem.id, 'arquivada')}
                className="px-3 py-1.5 text-xs font-medium bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition"
              >
                Arquivar
              </button>
            )}
            {mensagem.estado !== 'nao_lida' && (
              <button
                onClick={() => onChangeEstado(mensagem.id, 'nao_lida')}
                className="px-3 py-1.5 text-xs font-medium bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition"
              >
                Marcar Não Lida
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
