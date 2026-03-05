'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useRouter } from 'next/navigation';
import { agenciadosAPI, propostasAPI, tenantsAPI } from '@/lib/api';
import Link from 'next/link';
import DashboardNavbar from '@/components/DashboardNavbar';

export default function DashboardPage() {
  const { user, logout, loading } = useAuth();
  const router = useRouter();
  const [stats, setStats] = useState({
    agenciados: { total: 0, disponivel: 0, pendentes: 0 },
    propostas: { total: 0 },
    tenant: { total_agenciados: 0, total_propostas: 0 }
  });
  const [loadingStats, setLoadingStats] = useState(true);

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    }
  }, [user, loading, router]);

  useEffect(() => {
    if (user) {
      loadStats();
    }
  }, [user]);

  const loadStats = async () => {
    try {
      const [agenciadosStats, tenantStats] = await Promise.all([
        agenciadosAPI.getStats(),
        user?.tenant ? tenantsAPI.getStats(user.tenant) : Promise.resolve({})
      ]);

      setStats({
        agenciados: agenciadosStats,
        tenant: tenantStats
      });
    } catch (error) {
      console.error('Erro ao carregar estatísticas:', error);
    } finally {
      setLoadingStats(false);
    }
  };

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

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Header */}
        <div className="mb-8">
          <h2 className="text-3xl font-bold text-gray-800">Dashboard</h2>
          <p className="text-gray-600 mt-2">
            Bem-vindo ao sistema de gestão - {user.tenant_nome}
          </p>
        </div>

        {/* Stats Cards */}
        {loadingStats ? (
          <div className="text-center py-12">A carregar estatísticas...</div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
            <div className="bg-white p-6 rounded-lg shadow-lg border-l-4 border-blue-500">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm font-medium">Total Agenciados</p>
                  <p className="text-3xl font-bold text-gray-800 mt-2">
                    {stats.agenciados.total || 0}
                  </p>
                </div>
                <div className="bg-blue-100 p-3 rounded-full">
                  <svg className="w-8 h-8 text-blue-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                  </svg>
                </div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-lg shadow-lg border-l-4 border-green-500">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm font-medium">Disponíveis</p>
                  <p className="text-3xl font-bold text-gray-800 mt-2">
                    {stats.agenciados.disponivel || 0}
                  </p>
                </div>
                <div className="bg-green-100 p-3 rounded-full">
                  <svg className="w-8 h-8 text-green-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-lg shadow-lg border-l-4 border-yellow-500">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm font-medium">Pendentes</p>
                  <p className="text-3xl font-bold text-gray-800 mt-2">
                    {stats.agenciados.pendentes || 0}
                  </p>
                </div>
                <div className="bg-yellow-100 p-3 rounded-full">
                  <svg className="w-8 h-8 text-yellow-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                </div>
              </div>
            </div>

            <div className="bg-white p-6 rounded-lg shadow-lg border-l-4 border-brand-500">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-gray-600 text-sm font-medium">Propostas</p>
                  <p className="text-3xl font-bold text-gray-800 mt-2">
                    {stats.tenant.total_propostas || 0}
                  </p>
                </div>
                <div className="bg-brand-100 p-3 rounded-full">
                  <svg className="w-8 h-8 text-brand-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Quick Actions */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          <Link href="/dashboard/agenciados" className="block">
            <div className="bg-white p-6 rounded-lg shadow-lg hover:shadow-xl transition cursor-pointer border-2 border-transparent hover:border-brand-500">
              <h3 className="text-xl font-bold text-gray-800 mb-2">Gerir Agenciados</h3>
              <p className="text-gray-600">Ver, adicionar e editar agenciados</p>
            </div>
          </Link>

          <Link href="/dashboard/propostas" className="block">
            <div className="bg-white p-6 rounded-lg shadow-lg hover:shadow-xl transition cursor-pointer border-2 border-transparent hover:border-brand-500">
              <h3 className="text-xl font-bold text-gray-800 mb-2">Gerir Propostas</h3>
              <p className="text-gray-600">Ver, criar e gerir propostas de trabalho</p>
            </div>
          </Link>

          <Link href="/dashboard/inscricoes" className="block">
            <div className="bg-white p-6 rounded-lg shadow-lg hover:shadow-xl transition cursor-pointer border-2 border-transparent hover:border-brand-500">
              <h3 className="text-xl font-bold text-gray-800 mb-2">Gerir Inscrições</h3>
              <p className="text-gray-600">Rever fotos e aprovar inscrições pendentes</p>
            </div>
          </Link>

          <Link href="/dashboard/aniversarios" className="block">
            <div className="bg-white p-6 rounded-lg shadow-lg hover:shadow-xl transition cursor-pointer border-2 border-transparent hover:border-brand-500">
              <h3 className="text-xl font-bold text-gray-800 mb-2">Aniversários</h3>
              <p className="text-gray-600">Agenciados que fazem anos hoje</p>
            </div>
          </Link>

          <Link href="/dashboard/pagamentos" className="block">
            <div className="bg-white p-6 rounded-lg shadow-lg hover:shadow-xl transition cursor-pointer border-2 border-transparent hover:border-brand-500">
              <h3 className="text-xl font-bold text-gray-800 mb-2">Pagamentos Efetuados</h3>
              <p className="text-gray-600">Histórico de pagamentos aos agenciados</p>
            </div>
          </Link>

          <Link href="/dashboard/emails" className="block">
            <div className="bg-white p-6 rounded-lg shadow-lg hover:shadow-xl transition cursor-pointer border-2 border-transparent hover:border-brand-500">
              <h3 className="text-xl font-bold text-gray-800 mb-2">Emails</h3>
              <p className="text-gray-600">Histórico de emails enviados</p>
            </div>
          </Link>

          <Link href="/dashboard/website" className="block">
            <div className="bg-white p-6 rounded-lg shadow-lg hover:shadow-xl transition cursor-pointer border-2 border-transparent hover:border-brand-500">
              <h3 className="text-xl font-bold text-gray-800 mb-2">Gestão Website</h3>
              <p className="text-gray-600">Gerir projetos do site e mensagens de contacto</p>
            </div>
          </Link>

          {user?.permissoes?.role_tipo === 'admin' && (
            <Link href="/dashboard/admin/colaboradores" className="block">
              <div className="bg-white p-6 rounded-lg shadow-lg hover:shadow-xl transition cursor-pointer border-2 border-transparent hover:border-red-500">
                <h3 className="text-xl font-bold text-gray-800 mb-2">Administracao</h3>
                <p className="text-gray-600">Gerir colaboradores e permissoes</p>
              </div>
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}