'use client';

import { ReactNode, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { usePermissions } from '@/hooks/usePermissions';
import { useAuth } from '@/contexts/AuthContext';

type Modulo = 'dashboard' | 'agenciados' | 'propostas' | 'pagamentos' | 'inscricoes' | 'aniversarios';
type Acao = 'ver' | 'criar' | 'editar' | 'eliminar';

interface ProtectedRouteProps {
  modulo: Modulo;
  acao?: Acao;
  requireAdmin?: boolean;
  children: ReactNode;
}

/**
 * Guard de rota. Redireciona para /403 se o user não tiver permissão.
 */
export default function ProtectedRoute({
  modulo,
  acao = 'ver',
  requireAdmin = false,
  children,
}: ProtectedRouteProps) {
  const { user, loading } = useAuth();
  const { can, isAdmin } = usePermissions();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    if (!user) {
      router.push('/login');
      return;
    }

    if (requireAdmin && !isAdmin) {
      router.push('/403');
      return;
    }

    if (!can(modulo, acao)) {
      router.push('/403');
    }
  }, [user, loading, modulo, acao, requireAdmin, can, isAdmin, router]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-2xl">A carregar...</div>
      </div>
    );
  }

  if (!user) return null;
  if (requireAdmin && !isAdmin) return null;
  if (!can(modulo, acao)) return null;

  return <>{children}</>;
}
