'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { usePermissions } from '@/hooks/usePermissions';
import { useRouter } from 'next/navigation';
import axios from 'axios';
import { adminAPI, AuditLogEntry, Colaborador, ColaboradorCreate } from '@/lib/adminApi';
import Link from 'next/link';

const ROLE_LABELS: Record<string, string> = {
  admin: 'Administrador',
  booker: 'Booker',
  financeiro: 'Financeiro',
  visualizador: 'Visualizador',
  custom: 'Personalizado',
};

const ROLE_COLORS: Record<string, string> = {
  admin: 'bg-red-100 text-red-800',
  booker: 'bg-blue-100 text-blue-800',
  financeiro: 'bg-green-100 text-green-800',
  visualizador: 'bg-gray-100 text-gray-800',
  custom: 'bg-purple-100 text-purple-800',
};

const PERMISSION_GROUPS = [
  {
    titulo: 'Acesso a Paginas',
    campos: [
      { key: 'dashboard_ver', label: 'Dashboard' },
      { key: 'agenciados_ver', label: 'Agenciados - Ver' },
      { key: 'agenciados_criar', label: 'Agenciados - Criar' },
      { key: 'agenciados_editar', label: 'Agenciados - Editar' },
      { key: 'agenciados_eliminar', label: 'Agenciados - Eliminar' },
      { key: 'propostas_ver', label: 'Propostas - Ver' },
      { key: 'propostas_criar', label: 'Propostas - Criar' },
      { key: 'propostas_editar', label: 'Propostas - Editar' },
      { key: 'propostas_eliminar', label: 'Propostas - Eliminar' },
      { key: 'pagamentos_ver', label: 'Pagamentos - Ver' },
      { key: 'pagamentos_criar', label: 'Pagamentos - Criar' },
      { key: 'inscricoes_ver', label: 'Inscricoes - Ver' },
      { key: 'inscricoes_editar', label: 'Inscricoes - Editar' },
      { key: 'aniversarios_ver', label: 'Aniversarios - Ver' },
    ],
  },
  {
    titulo: 'Informacao Sensivel',
    campos: [
      { key: 'ver_valores_financeiros', label: 'Ver valores financeiros' },
      { key: 'ver_dados_pessoais', label: 'Ver dados pessoais' },
      { key: 'ver_pagamentos_efetuados', label: 'Ver pagamentos efetuados' },
      { key: 'exportar_dados', label: 'Exportar dados' },
    ],
  },
];

export default function ColaboradoresAdminPage() {
  const { user, loading: authLoading } = useAuth();
  const { isAdmin } = usePermissions();
  const router = useRouter();

  const [colaboradores, setColaboradores] = useState<Colaborador[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  // Modal novo colaborador
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createForm, setCreateForm] = useState<ColaboradorCreate>({
    username: '', email: '', first_name: '', last_name: '',
    password: '', role_tipo: 'visualizador',
  });
  const [createError, setCreateError] = useState('');
  const [creating, setCreating] = useState(false);

  // Drawer permissoes
  const [selectedColab, setSelectedColab] = useState<Colaborador | null>(null);
  const [editPerms, setEditPerms] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);
  const [drawerTab, setDrawerTab] = useState<'perfil' | 'permissoes' | 'sensivel' | 'historico'>('perfil');
  const [colabHistory, setColabHistory] = useState<AuditLogEntry[]>([]);

  // Password reset
  const [resetResult, setResetResult] = useState('');

  useEffect(() => {
    if (!authLoading && !user) router.push('/login');
    if (!authLoading && user && !isAdmin) router.push('/403');
  }, [user, authLoading, isAdmin, router]);

  const loadColaboradores = useCallback(async () => {
    try {
      setLoading(true);
      const data = await adminAPI.getColaboradores({ search });
      setColaboradores(data.results || data);
    } catch (err) {
      console.error('Erro ao carregar colaboradores:', err);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    if (user && isAdmin) loadColaboradores();
  }, [user, isAdmin, loadColaboradores]);

  useEffect(() => {
    if (user && isAdmin) {
      const timer = setTimeout(() => loadColaboradores(), 300);
      return () => clearTimeout(timer);
    }
  }, [user, isAdmin, loadColaboradores]);

  const handleCreate = async () => {
    setCreating(true);
    setCreateError('');
    try {
      await adminAPI.createColaborador(createForm);
      setShowCreateModal(false);
      setCreateForm({ username: '', email: '', first_name: '', last_name: '', password: '', role_tipo: 'visualizador' });
      loadColaboradores();
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        setCreateError(err.response?.data?.username?.[0] || err.response?.data?.email?.[0] || 'Erro ao criar colaborador.');
      } else {
        setCreateError('Erro ao criar colaborador.');
      }
    } finally {
      setCreating(false);
    }
  };

  const openDrawer = async (colab: Colaborador) => {
    setSelectedColab(colab);
    setDrawerTab('perfil');
    setResetResult('');
    // Carregar detalhe completo
    try {
      const detail = await adminAPI.getColaborador(colab.id);
      setSelectedColab(detail);
      const perms: Record<string, boolean> = {};
      for (const group of PERMISSION_GROUPS) {
        for (const campo of group.campos) {
          perms[campo.key] = detail[campo.key as keyof Colaborador] as boolean;
        }
      }
      setEditPerms(perms);
    } catch (err) {
      console.error(err);
    }
    // Carregar historico
    try {
      const hist = await adminAPI.getAuditoriaPorColaborador(colab.user.id);
      setColabHistory(hist);
    } catch {
      setColabHistory([]);
    }
  };

  const handleSavePerms = async () => {
    if (!selectedColab) return;
    setSaving(true);
    try {
      await adminAPI.updateColaborador(selectedColab.id, editPerms);
      loadColaboradores();
      // Refresh detail
      const detail = await adminAPI.getColaborador(selectedColab.id);
      setSelectedColab(detail);
    } catch (err) {
      console.error('Erro ao guardar permissoes:', err);
    } finally {
      setSaving(false);
    }
  };

  const handleResetPassword = async () => {
    if (!selectedColab) return;
    try {
      const result = await adminAPI.resetPassword(selectedColab.id);
      setResetResult(result.password);
    } catch (err) {
      console.error(err);
    }
  };

  const handleToggleAtivo = async (colab: Colaborador) => {
    try {
      if (colab.ativo) {
        await adminAPI.desativarColaborador(colab.id);
      } else {
        await adminAPI.ativarColaborador(colab.id);
      }
      loadColaboradores();
      if (selectedColab?.id === colab.id) {
        const detail = await adminAPI.getColaborador(colab.id);
        setSelectedColab(detail);
      }
    } catch (err: unknown) {
      if (axios.isAxiosError(err)) {
        alert(err.response?.data?.error || 'Erro ao alterar estado.');
      } else {
        alert('Erro ao alterar estado.');
      }
    }
  };

  const handleRoleChange = async (role_tipo: string) => {
    if (!selectedColab) return;
    try {
      // Obter template
      const tmpl = await adminAPI.getTemplate(role_tipo);
      const newPerms = { role_tipo, ...tmpl.permissoes };
      await adminAPI.updateColaborador(selectedColab.id, newPerms);
      const detail = await adminAPI.getColaborador(selectedColab.id);
      setSelectedColab(detail);
      const perms: Record<string, boolean> = {};
      for (const group of PERMISSION_GROUPS) {
        for (const campo of group.campos) {
          perms[campo.key] = detail[campo.key as keyof Colaborador] as boolean;
        }
      }
      setEditPerms(perms);
      loadColaboradores();
    } catch (err) {
      console.error(err);
    }
  };

  if (authLoading || !user || !isAdmin) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-2xl">A carregar...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Navbar */}
      <nav className="bg-brand-600 shadow-lg">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16">
            <div className="flex items-center space-x-4">
              <Link href="/dashboard">
                <img src="/logo.jpg" alt="Logo" className="h-10 object-contain cursor-pointer" />
              </Link>
              <span className="text-white font-semibold text-lg">Gestao de Colaboradores</span>
            </div>
            <div className="flex items-center space-x-4">
              <Link href="/dashboard/admin/auditoria" className="text-white/80 hover:text-white text-sm">
                Auditoria
              </Link>
              <Link href="/dashboard" className="text-white/80 hover:text-white text-sm">
                Dashboard
              </Link>
            </div>
          </div>
        </div>
      </nav>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="flex justify-between items-center mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-800">Colaboradores</h1>
            <p className="text-gray-600 mt-1">Gerir acessos e permissoes dos colaboradores</p>
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="bg-brand-600 text-white px-4 py-2 rounded-lg hover:bg-brand-700 transition"
          >
            + Novo Colaborador
          </button>
        </div>

        {/* Search */}
        <div className="mb-6">
          <input
            type="text"
            placeholder="Pesquisar por nome, email ou username..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full max-w-md px-4 py-2 border rounded-lg focus:ring-2 focus:ring-brand-500 focus:border-transparent"
          />
        </div>

        {/* Table */}
        {loading ? (
          <div className="text-center py-12">A carregar...</div>
        ) : (
          <div className="bg-white rounded-lg shadow overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Nome</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Email</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Role</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Estado</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Ultimo Acesso</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Acoes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {colaboradores.map((colab) => (
                  <tr key={colab.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap">
                      <div className="text-sm font-medium text-gray-900">{colab.nome}</div>
                      <div className="text-sm text-gray-500">@{colab.user.username}</div>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {colab.user.email}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${ROLE_COLORS[colab.role_tipo] || 'bg-gray-100 text-gray-800'}`}>
                        {ROLE_LABELS[colab.role_tipo] || colab.role_tipo}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap">
                      <span className={`px-2 py-1 text-xs font-medium rounded-full ${colab.ativo ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'}`}>
                        {colab.ativo ? 'Ativo' : 'Inativo'}
                      </span>
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {colab.ultimo_acesso ? new Date(colab.ultimo_acesso).toLocaleString('pt-PT') : 'Nunca'}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm space-x-2">
                      <button
                        onClick={() => openDrawer(colab)}
                        className="text-brand-600 hover:text-brand-800 font-medium"
                      >
                        Gerir
                      </button>
                      {colab.role_tipo !== 'admin' && (
                        <button
                          onClick={() => handleToggleAtivo(colab)}
                          className={`${colab.ativo ? 'text-red-600 hover:text-red-800' : 'text-green-600 hover:text-green-800'} font-medium`}
                        >
                          {colab.ativo ? 'Desativar' : 'Ativar'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {colaboradores.length === 0 && (
              <div className="text-center py-8 text-gray-500">Nenhum colaborador encontrado.</div>
            )}
          </div>
        )}
      </div>

      {/* Modal Novo Colaborador */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-lg p-6 w-full max-w-md">
            <h2 className="text-xl font-bold mb-4">Novo Colaborador</h2>
            {createError && (
              <div className="bg-red-50 text-red-700 p-3 rounded mb-4">{createError}</div>
            )}
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text" placeholder="Nome"
                  value={createForm.first_name}
                  onChange={(e) => setCreateForm({ ...createForm, first_name: e.target.value })}
                  className="px-3 py-2 border rounded-lg"
                />
                <input
                  type="text" placeholder="Apelido"
                  value={createForm.last_name}
                  onChange={(e) => setCreateForm({ ...createForm, last_name: e.target.value })}
                  className="px-3 py-2 border rounded-lg"
                />
              </div>
              <input
                type="text" placeholder="Username"
                value={createForm.username}
                onChange={(e) => setCreateForm({ ...createForm, username: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg"
              />
              <input
                type="email" placeholder="Email"
                value={createForm.email}
                onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg"
              />
              <input
                type="text" placeholder="Password"
                value={createForm.password}
                onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg"
              />
              <select
                value={createForm.role_tipo}
                onChange={(e) => setCreateForm({ ...createForm, role_tipo: e.target.value })}
                className="w-full px-3 py-2 border rounded-lg"
              >
                <option value="admin">Administrador</option>
                <option value="booker">Booker</option>
                <option value="financeiro">Financeiro</option>
                <option value="visualizador">Visualizador</option>
              </select>
            </div>
            <div className="flex justify-end space-x-3 mt-6">
              <button
                onClick={() => setShowCreateModal(false)}
                className="px-4 py-2 text-gray-600 hover:text-gray-800"
              >
                Cancelar
              </button>
              <button
                onClick={handleCreate}
                disabled={creating || !createForm.username || !createForm.email || !createForm.password}
                className="bg-brand-600 text-white px-4 py-2 rounded-lg hover:bg-brand-700 disabled:opacity-50"
              >
                {creating ? 'A criar...' : 'Criar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Drawer Permissoes */}
      {selectedColab && (
        <div className="fixed inset-0 bg-black/50 flex justify-end z-50">
          <div className="bg-white w-full max-w-2xl h-full overflow-y-auto shadow-xl">
            <div className="p-6">
              {/* Header */}
              <div className="flex justify-between items-center mb-6">
                <div>
                  <h2 className="text-xl font-bold text-gray-800">{selectedColab.nome}</h2>
                  <p className="text-gray-500">@{selectedColab.user.username} &middot; {selectedColab.user.email}</p>
                </div>
                <button onClick={() => setSelectedColab(null)} className="text-gray-400 hover:text-gray-600 text-2xl">
                  &times;
                </button>
              </div>

              {/* Tabs */}
              <div className="flex space-x-1 mb-6 border-b">
                {[
                  { key: 'perfil', label: 'Perfil' },
                  { key: 'permissoes', label: 'Paginas' },
                  { key: 'sensivel', label: 'Info Sensivel' },
                  { key: 'historico', label: 'Historico' },
                ].map((tab) => (
                  <button
                    key={tab.key}
                    onClick={() => setDrawerTab(tab.key as typeof drawerTab)}
                    className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${
                      drawerTab === tab.key
                        ? 'border-brand-600 text-brand-600'
                        : 'border-transparent text-gray-500 hover:text-gray-700'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Tab: Perfil */}
              {drawerTab === 'perfil' && (
                <div className="space-y-6">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-2">Role</label>
                    <select
                      value={selectedColab.role_tipo}
                      onChange={(e) => handleRoleChange(e.target.value)}
                      disabled={selectedColab.role_tipo === 'admin'}
                      className="w-full px-3 py-2 border rounded-lg disabled:bg-gray-100"
                    >
                      <option value="admin">Administrador</option>
                      <option value="booker">Booker</option>
                      <option value="financeiro">Financeiro</option>
                      <option value="visualizador">Visualizador</option>
                      <option value="custom">Personalizado</option>
                    </select>
                  </div>
                  <div className="flex items-center justify-between p-4 bg-gray-50 rounded-lg">
                    <div>
                      <p className="font-medium">Estado da conta</p>
                      <p className="text-sm text-gray-500">
                        {selectedColab.ativo ? 'Conta ativa' : 'Conta desativada'}
                      </p>
                    </div>
                    <span className={`px-3 py-1 rounded-full text-sm font-medium ${
                      selectedColab.ativo ? 'bg-green-100 text-green-800' : 'bg-red-100 text-red-800'
                    }`}>
                      {selectedColab.ativo ? 'Ativo' : 'Inativo'}
                    </span>
                  </div>
                  <div className="p-4 bg-gray-50 rounded-lg">
                    <p className="font-medium mb-2">Reset Password</p>
                    <button
                      onClick={handleResetPassword}
                      className="bg-yellow-500 text-white px-4 py-2 rounded-lg hover:bg-yellow-600 text-sm"
                    >
                      Gerar Nova Password
                    </button>
                    {resetResult && (
                      <div className="mt-3 p-3 bg-yellow-50 border border-yellow-200 rounded">
                        <p className="text-sm text-yellow-800">Nova password:</p>
                        <p className="font-mono text-lg font-bold text-yellow-900 select-all">{resetResult}</p>
                        <p className="text-xs text-yellow-600 mt-1">Copie e envie ao colaborador. Nao sera mostrada novamente.</p>
                      </div>
                    )}
                  </div>
                  <div className="text-sm text-gray-500 space-y-1">
                    <p>Criado em: {new Date(selectedColab.data_criacao).toLocaleString('pt-PT')}</p>
                    <p>Ultimo acesso: {selectedColab.ultimo_acesso ? new Date(selectedColab.ultimo_acesso).toLocaleString('pt-PT') : 'Nunca'}</p>
                    {selectedColab.criado_por_nome && <p>Criado por: {selectedColab.criado_por_nome}</p>}
                  </div>
                </div>
              )}

              {/* Tab: Permissoes (Paginas) */}
              {drawerTab === 'permissoes' && (
                <div className="space-y-4">
                  {selectedColab.role_tipo === 'admin' ? (
                    <div className="p-4 bg-blue-50 text-blue-700 rounded-lg">
                      Administradores tem acesso total. As permissoes nao podem ser alteradas.
                    </div>
                  ) : (
                    <>
                      <div className="space-y-2">
                        {PERMISSION_GROUPS[0].campos.map((campo) => (
                          <label key={campo.key} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 cursor-pointer">
                            <span className="text-sm">{campo.label}</span>
                            <input
                              type="checkbox"
                              checked={editPerms[campo.key] || false}
                              onChange={(e) => setEditPerms({ ...editPerms, [campo.key]: e.target.checked })}
                              className="h-5 w-5 text-brand-600 rounded focus:ring-brand-500"
                            />
                          </label>
                        ))}
                      </div>
                      <button
                        onClick={handleSavePerms}
                        disabled={saving}
                        className="w-full bg-brand-600 text-white py-2 rounded-lg hover:bg-brand-700 disabled:opacity-50"
                      >
                        {saving ? 'A guardar...' : 'Guardar Permissoes'}
                      </button>
                    </>
                  )}
                </div>
              )}

              {/* Tab: Info Sensivel */}
              {drawerTab === 'sensivel' && (
                <div className="space-y-4">
                  {selectedColab.role_tipo === 'admin' ? (
                    <div className="p-4 bg-blue-50 text-blue-700 rounded-lg">
                      Administradores tem acesso total a informacao sensivel.
                    </div>
                  ) : (
                    <>
                      <div className="space-y-2">
                        {PERMISSION_GROUPS[1].campos.map((campo) => (
                          <label key={campo.key} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg hover:bg-gray-100 cursor-pointer">
                            <span className="text-sm">{campo.label}</span>
                            <input
                              type="checkbox"
                              checked={editPerms[campo.key] || false}
                              onChange={(e) => setEditPerms({ ...editPerms, [campo.key]: e.target.checked })}
                              className="h-5 w-5 text-brand-600 rounded focus:ring-brand-500"
                            />
                          </label>
                        ))}
                      </div>
                      <button
                        onClick={handleSavePerms}
                        disabled={saving}
                        className="w-full bg-brand-600 text-white py-2 rounded-lg hover:bg-brand-700 disabled:opacity-50"
                      >
                        {saving ? 'A guardar...' : 'Guardar Permissoes'}
                      </button>
                    </>
                  )}
                </div>
              )}

              {/* Tab: Historico */}
              {drawerTab === 'historico' && (
                <div className="space-y-3">
                  {colabHistory.length === 0 ? (
                    <p className="text-gray-500 text-center py-8">Sem registos de atividade.</p>
                  ) : (
                    colabHistory.map((log: AuditLogEntry) => {
                      const isDelete = log.acao === 'eliminar';
                      const isEdit = log.acao === 'editar';
                      const isCreate = log.acao === 'criar';
                      const isLogin = log.acao === 'login';

                      // Compute field-by-field diff for edits
                      const diffEntries: { label: string; old: string; new_: string }[] = [];
                      if (isEdit && log.dados_anteriores && log.dados_novos) {
                        const ignoreKeys = new Set(['id', 'tenant', 'created_at', 'updated_at', 'bubble_unique_id']);
                        const allKeys = new Set([
                          ...Object.keys(log.dados_anteriores),
                          ...Object.keys(log.dados_novos),
                        ]);
                        allKeys.forEach((key) => {
                          if (ignoreKeys.has(key)) return;
                          const oldVal = log.dados_anteriores[key];
                          const newVal = log.dados_novos[key];
                          const oldStr = oldVal != null ? String(oldVal) : '';
                          const newStr = newVal != null ? String(newVal) : '';
                          if (oldStr !== newStr) {
                            diffEntries.push({
                              label: key.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()),
                              old: oldVal != null && oldVal !== '' ? String(oldVal) : '(vazio)',
                              new_: newVal != null && newVal !== '' ? String(newVal) : '(vazio)',
                            });
                          }
                        });
                      }

                      const acaoColors: Record<string, string> = {
                        criar: 'bg-green-100 text-green-800',
                        editar: 'bg-blue-100 text-blue-800',
                        eliminar: 'bg-red-100 text-red-800',
                        login: 'bg-purple-100 text-purple-800',
                        ativar: 'bg-emerald-100 text-emerald-800',
                        desativar: 'bg-orange-100 text-orange-800',
                        reset_password: 'bg-yellow-100 text-yellow-800',
                      };

                      return (
                        <div
                          key={log.id}
                          className={`p-3 rounded-lg border ${
                            isDelete ? 'bg-red-50 border-red-200' : 'bg-gray-50 border-gray-200'
                          }`}
                        >
                          {/* Header row */}
                          <div className="flex justify-between items-start">
                            <div className="flex items-center gap-2">
                              <span className={`px-2 py-0.5 text-xs font-medium rounded-full ${acaoColors[log.acao] || 'bg-gray-100 text-gray-800'}`}>
                                {log.acao}
                              </span>
                              <span className="text-sm text-gray-500">{log.modulo}</span>
                            </div>
                            <span className="text-xs text-gray-400">
                              {new Date(log.timestamp).toLocaleString('pt-PT')}
                            </span>
                          </div>

                          {/* Object description */}
                          {log.objeto_descricao && (
                            <p className="text-sm text-gray-700 mt-1 font-medium">{log.objeto_descricao}</p>
                          )}

                          {/* Rich detail text from backend */}
                          {log.detalhe && (
                            <p className={`text-sm mt-1 ${isDelete ? 'text-red-700 font-medium' : 'text-gray-600'}`}>
                              {log.detalhe}
                            </p>
                          )}

                          {/* Fallback summary for creates without detalhe (old logs) */}
                          {isCreate && !log.detalhe && log.dados_novos && (() => {
                            const d = log.dados_novos;
                            const parts: string[] = [];
                            if (log.objeto_tipo === 'PropostaFig' || log.modulo === 'propostas') {
                              if (d.nome) parts.push(`Proposta: ${d.nome}`);
                              if (d.produtora) parts.push(`Produtora: ${d.produtora}`);
                              if (d.estado) parts.push(`Estado: ${d.estado}`);
                            } else if (log.objeto_tipo === 'PagamentoEfetuado' || log.modulo === 'pagamentos') {
                              if (d.valor) parts.push(`Valor: €${d.valor}`);
                              if (d.numero_rv) parts.push(`RV: ${d.numero_rv}`);
                              if (d.data_rv) parts.push(`Data RV: ${d.data_rv}`);
                            } else if (log.objeto_tipo === 'UserInfo' || log.modulo === 'agenciados') {
                              if (d.nome_artistico) parts.push(`Agenciado: ${d.nome_artistico}`);
                              else if (d.nome_completo) parts.push(`Agenciado: ${d.nome_completo}`);
                            }
                            if (parts.length === 0) return null;
                            return <p className="text-sm text-gray-600 mt-1">{parts.join(' | ')}</p>;
                          })()}

                          {/* CREATE: show key fields directly, rest in expandable */}
                          {isCreate && log.dados_novos && Object.keys(log.dados_novos).length > 0 && (() => {
                            const ignoreKeys = new Set(['id', 'tenant', 'created_at', 'updated_at', 'bubble_unique_id', 'totais', 'dados_raw', 'user_info', 'proposta']);
                            const priorityKeys = ['nome', 'produtora', 'estado', 'valor', 'nome_artistico', 'nome_completo', 'nome_rv', 'numero_rv', 'data_rv', 'propostas_a_pagar', 'descricao', 'data_pagamento', 'email', 'numero_dia', 'data_filmagem', 'cachet_agenciado', 'cachet_em', 'tipo'];
                            const allEntries = Object.entries(log.dados_novos)
                              .filter(([k]) => !ignoreKeys.has(k))
                              .filter(([, v]) => v != null && v !== '' && String(v) !== '[object Object]');
                            const mainEntries = allEntries.filter(([k]) => priorityKeys.includes(k));
                            const extraEntries = allEntries.filter(([k]) => !priorityKeys.includes(k));
                            const formatLabel = (k: string) => {
                              const labels: Record<string, string> = {
                                nome: 'Nome', produtora: 'Produtora', estado: 'Estado', descricao: 'Descrição',
                                cachet_agenciado: 'Cachet Agenciado', cachet_em: 'Cachet EM', cachet_em_tipo_1: 'Cachet EM Tipo 1',
                                cachet_em_tipo_2: 'Cachet EM Tipo 2', data_pagamento: 'Data Pagamento',
                                observacoes_financeiro: 'Obs. Financeiro', email_enviado: 'Email Enviado',
                                valor: 'Valor', nome_rv: 'Nome RV', numero_rv: 'Nº RV', data_rv: 'Data RV',
                                propostas_a_pagar: 'Propostas a Pagar', nome_artistico: 'Nome Artístico',
                                nome_completo: 'Nome Completo', email: 'Email', telefone: 'Telefone',
                                numero_dia: 'Dia Nº', data_filmagem: 'Data Filmagem', tipo: 'Tipo',
                                cachet_crowd: 'Cachet Crowd', cachet_crowd_em: 'Cachet Crowd EM',
                              };
                              return labels[k] || k.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase());
                            };

                            // For PropostaFig creates, find related DiaFilmagem logs
                            const isPropostaCreate = log.objeto_tipo === 'PropostaFig' || (log.modulo === 'propostas' && log.objeto_tipo !== 'DiaFilmagem');
                            const relatedDias = isPropostaCreate
                              ? colabHistory.filter((h: AuditLogEntry) =>
                                  h.acao === 'criar' &&
                                  h.objeto_tipo === 'DiaFilmagem' &&
                                  h.dados_novos?.proposta === log.objeto_id
                                )
                              : [];

                            return (
                              <div className="mt-2">
                                {/* Key fields shown directly */}
                                {mainEntries.length > 0 && (
                                  <div className="p-2 bg-green-50 rounded border border-green-200 text-xs space-y-1">
                                    {mainEntries.map(([k, v]) => (
                                      <div key={k} className="flex gap-2">
                                        <span className="text-gray-500 min-w-[120px] font-medium">{formatLabel(k)}:</span>
                                        <span className="text-gray-800">{typeof v === 'number' && (k.startsWith('cachet') || k === 'valor') ? `€${v}` : String(v)}</span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                                {/* Expandable: filming days (for PropostaFig) + remaining fields */}
                                {(relatedDias.length > 0 || extraEntries.length > 0) && (
                                  <details className="mt-1">
                                    <summary className="text-xs text-gray-400 cursor-pointer hover:text-gray-600">
                                      Ver todos os campos {relatedDias.length > 0 ? `(${relatedDias.length} dia${relatedDias.length > 1 ? 's' : ''} de filmagem)` : `(${extraEntries.length})`}
                                    </summary>
                                    <div className="mt-1 space-y-2 max-h-64 overflow-auto">
                                      {/* Filming days */}
                                      {relatedDias.length > 0 && (
                                        <div className="space-y-1">
                                          {relatedDias.map((dia: AuditLogEntry, idx: number) => {
                                            const d = dia.dados_novos || {};
                                            return (
                                              <div key={dia.id || idx} className="p-2 bg-blue-50 rounded border border-blue-200 text-xs">
                                                <div className="font-medium text-blue-800 mb-1">
                                                  Dia {String(d.numero_dia || idx + 1)}{d.data_filmagem ? ` — ${String(d.data_filmagem)}` : ''}{d.tipo ? ` (${String(d.tipo)})` : ''}
                                                </div>
                                                <div className="space-y-0.5 text-gray-700">
                                                  {d.cachet_agenciado != null && d.cachet_agenciado !== '' && (
                                                    <div>Cachet Agenciado: <span className="font-medium">€{String(d.cachet_agenciado)}</span></div>
                                                  )}
                                                  {d.cachet_em != null && d.cachet_em !== '' && (
                                                    <div>Cachet EM: <span className="font-medium">€{String(d.cachet_em)}</span></div>
                                                  )}
                                                  {d.cachet_crowd != null && d.cachet_crowd !== '' && d.cachet_crowd !== 0 && (
                                                    <div>Cachet Crowd: <span className="font-medium">€{String(d.cachet_crowd)}</span></div>
                                                  )}
                                                  {d.cachet_crowd_em != null && d.cachet_crowd_em !== '' && d.cachet_crowd_em !== 0 && (
                                                    <div>Cachet Crowd EM: <span className="font-medium">€{String(d.cachet_crowd_em)}</span></div>
                                                  )}
                                                </div>
                                              </div>
                                            );
                                          })}
                                        </div>
                                      )}
                                      {/* Other extra fields */}
                                      {extraEntries.length > 0 && (
                                        <div className="p-2 bg-white rounded border text-xs space-y-1">
                                          {extraEntries.map(([k, v]) => (
                                            <div key={k} className="flex gap-2">
                                              <span className="text-gray-500 min-w-[120px]">{formatLabel(k)}:</span>
                                              <span className="text-gray-800">{typeof v === 'number' && (k.startsWith('cachet') || k === 'valor') ? `€${v}` : String(v)}</span>
                                            </div>
                                          ))}
                                        </div>
                                      )}
                                    </div>
                                  </details>
                                )}
                              </div>
                            );
                          })()}

                          {/* EDIT: field-by-field diff */}
                          {isEdit && diffEntries.length > 0 && (
                            <div className="mt-2 space-y-1">
                              {diffEntries.map((d, i) => (
                                <div key={i} className="text-xs p-2 bg-white rounded border">
                                  <span className="font-medium text-gray-700">{d.label}</span>
                                  <div className="flex items-center gap-2 mt-0.5">
                                    <span className="text-red-600 line-through">{d.old}</span>
                                    <span className="text-gray-400">→</span>
                                    <span className="text-green-700 font-medium">{d.new_}</span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                          {isEdit && diffEntries.length === 0 && !log.detalhe && (
                            <p className="text-xs text-gray-400 mt-1">Edição sem alterações visíveis</p>
                          )}

                          {/* DELETE: expandable snapshot */}
                          {isDelete && log.dados_anteriores && Object.keys(log.dados_anteriores).length > 0 && (
                            <details className="mt-2">
                              <summary className="text-xs text-red-500 cursor-pointer hover:text-red-700 font-medium">
                                Ver snapshot dos dados eliminados
                              </summary>
                              <div className="mt-1 p-2 bg-white rounded border border-red-200 text-xs space-y-1 max-h-48 overflow-auto">
                                {Object.entries(log.dados_anteriores)
                                  .filter(([, v]) => v != null && v !== '')
                                  .map(([k, v]) => (
                                    <div key={k} className="flex gap-2">
                                      <span className="text-gray-500 min-w-[120px]">
                                        {k.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase())}:
                                      </span>
                                      <span className="text-gray-800">{String(v)}</span>
                                    </div>
                                  ))}
                              </div>
                            </details>
                          )}

                          {/* LOGIN: show IP if available */}
                          {isLogin && log.ip_address && (
                            <p className="text-xs text-gray-400 mt-1">IP: {log.ip_address}</p>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
