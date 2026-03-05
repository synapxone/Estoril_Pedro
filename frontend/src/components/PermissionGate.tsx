'use client';

import { ReactNode } from 'react';
import { usePermissions } from '@/hooks/usePermissions';

type Modulo = 'dashboard' | 'agenciados' | 'propostas' | 'pagamentos' | 'inscricoes' | 'aniversarios';
type Acao = 'ver' | 'criar' | 'editar' | 'eliminar';

interface PermissionGateProps {
  modulo: Modulo;
  acao: Acao;
  children: ReactNode;
  fallback?: ReactNode;
}

/**
 * Renderiza children apenas se o user tiver permissão para o módulo + ação.
 * Caso contrário, renderiza fallback (ou nada).
 */
export default function PermissionGate({ modulo, acao, children, fallback = null }: PermissionGateProps) {
  const { can } = usePermissions();

  if (!can(modulo, acao)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
