'use client';

import { useAuth } from '@/contexts/AuthContext';

export interface Permissoes {
  role_tipo: string;
  dashboard_ver: boolean;
  agenciados_ver: boolean;
  agenciados_criar: boolean;
  agenciados_editar: boolean;
  agenciados_eliminar: boolean;
  propostas_ver: boolean;
  propostas_criar: boolean;
  propostas_editar: boolean;
  propostas_eliminar: boolean;
  pagamentos_ver: boolean;
  pagamentos_criar: boolean;
  inscricoes_ver: boolean;
  inscricoes_editar: boolean;
  aniversarios_ver: boolean;
  ver_valores_financeiros: boolean;
  ver_dados_pessoais: boolean;
  ver_pagamentos_efetuados: boolean;
  exportar_dados: boolean;
  ativo: boolean;
}

type Modulo = 'dashboard' | 'agenciados' | 'propostas' | 'pagamentos' | 'inscricoes' | 'aniversarios';
type Acao = 'ver' | 'criar' | 'editar' | 'eliminar';

const DEFAULT_PERMISSOES: Permissoes = {
  role_tipo: 'admin',
  dashboard_ver: true,
  agenciados_ver: true, agenciados_criar: true,
  agenciados_editar: true, agenciados_eliminar: true,
  propostas_ver: true, propostas_criar: true,
  propostas_editar: true, propostas_eliminar: true,
  pagamentos_ver: true, pagamentos_criar: true,
  inscricoes_ver: true, inscricoes_editar: true,
  aniversarios_ver: true,
  ver_valores_financeiros: true, ver_dados_pessoais: true,
  ver_pagamentos_efetuados: true, exportar_dados: true,
  ativo: true,
};

export function usePermissions() {
  const { user } = useAuth();
  const permissoes: Permissoes = user?.permissoes || DEFAULT_PERMISSOES;
  const isAdmin = permissoes.role_tipo === 'admin';

  const can = (modulo: Modulo, acao: Acao): boolean => {
    if (isAdmin) return true;
    const key = `${modulo}_${acao}` as keyof Permissoes;
    return !!permissoes[key];
  };

  const canSeeFinancials = isAdmin || permissoes.ver_valores_financeiros;
  const canSeePersonalData = isAdmin || permissoes.ver_dados_pessoais;
  const canSeePayments = isAdmin || permissoes.ver_pagamentos_efetuados;
  const canExport = isAdmin || permissoes.exportar_dados;

  return {
    permissoes,
    isAdmin,
    can,
    canSeeFinancials,
    canSeePersonalData,
    canSeePayments,
    canExport,
  };
}
