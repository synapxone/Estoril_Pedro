'use client';

import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { usePermissions } from '@/hooks/usePermissions';
import { useRouter } from 'next/navigation';
import { adminAPI, AuditLogEntry } from '@/lib/adminApi';
import Link from 'next/link';

const ACAO_COLORS: Record<string, string> = {
  criar: 'bg-green-100 text-green-800',
  editar: 'bg-blue-100 text-blue-800',
  eliminar: 'bg-red-100 text-red-800',
  login: 'bg-purple-100 text-purple-800',
  ativar: 'bg-emerald-100 text-emerald-800',
  desativar: 'bg-orange-100 text-orange-800',
  reset_password: 'bg-yellow-100 text-yellow-800',
};

const MODULO_LABELS: Record<string, string> = {
  agenciados: 'Agenciados',
  propostas: 'Propostas',
  pagamentos: 'Pagamentos',
  colaboradores: 'Colaboradores',
  auth: 'Autenticacao',
};

export default function AuditoriaPage() {
  const { user, loading: authLoading } = useAuth();
  const { isAdmin } = usePermissions();
  const router = useRouter();

  const [logs, setLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);

  // Filtros
  const [filtroModulo, setFiltroModulo] = useState('');
  const [filtroAcao, setFiltroAcao] = useState('');
  const [filtroSearch, setFiltroSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [filtroDataInicio, setFiltroDataInicio] = useState('');
  const [filtroDataFim, setFiltroDataFim] = useState('');

  // Expandido
  const [expandedId, setExpandedId] = useState<number | null>(null);

  useEffect(() => {
    if (!authLoading && !user) router.push('/login');
    if (!authLoading && user && !isAdmin) router.push('/403');
  }, [user, authLoading, isAdmin, router]);

  // Debounce search input: update debouncedSearch after 300ms delay
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(filtroSearch);
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [filtroSearch]);

  const loadLogs = useCallback(async () => {
    try {
      setLoading(true);
      const params: Record<string, string | number> = { page };
      if (filtroModulo) params.modulo = filtroModulo;
      if (filtroAcao) params.acao = filtroAcao;
      if (debouncedSearch) params.search = debouncedSearch;
      if (filtroDataInicio) params.data_inicio = filtroDataInicio;
      if (filtroDataFim) params.data_fim = filtroDataFim;

      const data = await adminAPI.getAuditoria(params);
      setLogs(data.results || data);
      setTotalCount(data.count || (data.results || data).length);
    } catch (err) {
      console.error('Erro ao carregar auditoria:', err);
    } finally {
      setLoading(false);
    }
  }, [page, filtroModulo, filtroAcao, debouncedSearch, filtroDataInicio, filtroDataFim]);

  useEffect(() => {
    if (user && isAdmin) loadLogs();
  }, [user, isAdmin, loadLogs]);

  const handleExportCsv = async () => {
    try {
      const params: Record<string, string | number> = {};
      if (filtroModulo) params.modulo = filtroModulo;
      if (filtroAcao) params.acao = filtroAcao;
      if (filtroDataInicio) params.data_inicio = filtroDataInicio;
      if (filtroDataFim) params.data_fim = filtroDataFim;

      const blob = await adminAPI.exportarAuditoriaCsv(params);
      const url = window.URL.createObjectURL(new Blob([blob]));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'auditoria.csv';
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Erro ao exportar:', err);
    }
  };

  const totalPages = Math.ceil(totalCount / 20);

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
              <span className="text-white font-semibold text-lg">Auditoria</span>
            </div>
            <div className="flex items-center space-x-4">
              <Link href="/dashboard/admin/colaboradores" className="text-white/80 hover:text-white text-sm">
                Colaboradores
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
            <h1 className="text-2xl font-bold text-gray-800">Registos de Auditoria</h1>
            <p className="text-gray-600 mt-1">{totalCount} registos encontrados</p>
          </div>
          <button
            onClick={handleExportCsv}
            className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 transition text-sm"
          >
            Exportar CSV
          </button>
        </div>

        {/* Filtros */}
        <div className="bg-white p-4 rounded-lg shadow mb-6">
          <div className="grid grid-cols-1 md:grid-cols-5 gap-3">
            <input
              type="text"
              placeholder="Pesquisar..."
              value={filtroSearch}
              onChange={(e) => setFiltroSearch(e.target.value)}
              className="px-3 py-2 border rounded-lg text-sm"
            />
            <select
              value={filtroModulo}
              onChange={(e) => { setFiltroModulo(e.target.value); setPage(1); }}
              className="px-3 py-2 border rounded-lg text-sm"
            >
              <option value="">Todos os modulos</option>
              <option value="agenciados">Agenciados</option>
              <option value="propostas">Propostas</option>
              <option value="pagamentos">Pagamentos</option>
              <option value="colaboradores">Colaboradores</option>
              <option value="auth">Autenticacao</option>
            </select>
            <select
              value={filtroAcao}
              onChange={(e) => { setFiltroAcao(e.target.value); setPage(1); }}
              className="px-3 py-2 border rounded-lg text-sm"
            >
              <option value="">Todas as acoes</option>
              <option value="criar">Criar</option>
              <option value="editar">Editar</option>
              <option value="eliminar">Eliminar</option>
              <option value="login">Login</option>
              <option value="ativar">Ativar</option>
              <option value="desativar">Desativar</option>
              <option value="reset_password">Reset Password</option>
            </select>
            <input
              type="date"
              value={filtroDataInicio}
              onChange={(e) => { setFiltroDataInicio(e.target.value); setPage(1); }}
              className="px-3 py-2 border rounded-lg text-sm"
              placeholder="Data inicio"
            />
            <input
              type="date"
              value={filtroDataFim}
              onChange={(e) => { setFiltroDataFim(e.target.value); setPage(1); }}
              className="px-3 py-2 border rounded-lg text-sm"
              placeholder="Data fim"
            />
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="text-center py-12">A carregar...</div>
        ) : (
          <div className="bg-white rounded-lg shadow overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Data/Hora</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Colaborador</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Acao</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Modulo</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">Descricao</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">IP</th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {logs.map((log) => (
                  <>
                    <tr key={log.id} className="hover:bg-gray-50 cursor-pointer" onClick={() => setExpandedId(expandedId === log.id ? null : log.id)}>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                        {new Date(log.timestamp).toLocaleString('pt-PT')}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm font-medium text-gray-900">
                        {log.colaborador_nome}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className={`px-2 py-1 text-xs font-medium rounded-full ${ACAO_COLORS[log.acao] || 'bg-gray-100 text-gray-800'}`}>
                          {log.acao}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-500">
                        {MODULO_LABELS[log.modulo] || log.modulo}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-500 max-w-xs truncate">
                        {log.objeto_descricao || log.detalhe || '-'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-400">
                        {log.ip_address || '-'}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-sm text-gray-400">
                        {expandedId === log.id ? '▲' : '▼'}
                      </td>
                    </tr>
                    {expandedId === log.id && (
                      <tr key={`${log.id}-detail`}>
                        <td colSpan={7} className="px-4 py-4 bg-gray-50">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {Object.keys(log.dados_anteriores || {}).length > 0 && (
                              <div>
                                <h4 className="text-sm font-medium text-gray-700 mb-2">Dados Anteriores</h4>
                                <pre className="text-xs bg-white p-3 rounded border overflow-auto max-h-48">
                                  {JSON.stringify(log.dados_anteriores, null, 2)}
                                </pre>
                              </div>
                            )}
                            {Object.keys(log.dados_novos || {}).length > 0 && (
                              <div>
                                <h4 className="text-sm font-medium text-gray-700 mb-2">Dados Novos</h4>
                                <pre className="text-xs bg-white p-3 rounded border overflow-auto max-h-48">
                                  {JSON.stringify(log.dados_novos, null, 2)}
                                </pre>
                              </div>
                            )}
                          </div>
                          {log.user_agent && (
                            <p className="text-xs text-gray-400 mt-2">User-Agent: {log.user_agent}</p>
                          )}
                        </td>
                      </tr>
                    )}
                  </>
                ))}
              </tbody>
            </table>
            {logs.length === 0 && (
              <div className="text-center py-8 text-gray-500">Nenhum registo encontrado.</div>
            )}

            {/* Paginacao */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between px-4 py-3 border-t">
                <button
                  onClick={() => setPage(Math.max(1, page - 1))}
                  disabled={page === 1}
                  className="px-3 py-1 text-sm border rounded disabled:opacity-50"
                >
                  Anterior
                </button>
                <span className="text-sm text-gray-500">
                  Pagina {page} de {totalPages}
                </span>
                <button
                  onClick={() => setPage(Math.min(totalPages, page + 1))}
                  disabled={page >= totalPages}
                  className="px-3 py-1 text-sm border rounded disabled:opacity-50"
                >
                  Seguinte
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
