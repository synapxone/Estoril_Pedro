import api from './api';

export interface Colaborador {
  id: number;
  user: {
    id: number;
    username: string;
    email: string;
    first_name: string;
    last_name: string;
    is_active: boolean;
  };
  nome: string;
  tenant: number;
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
  password_temporaria: boolean;
  data_criacao: string;
  ultimo_acesso: string | null;
  criado_por: number | null;
  criado_por_nome: string | null;
}

export interface AuditLogEntry {
  id: number;
  colaborador: number | null;
  colaborador_nome: string;
  tenant: number | null;
  timestamp: string;
  acao: string;
  modulo: string;
  objeto_tipo: string;
  objeto_id: number | null;
  objeto_descricao: string;
  dados_anteriores: Record<string, unknown>;
  dados_novos: Record<string, unknown>;
  ip_address: string | null;
  user_agent: string;
  detalhe: string;
}

export interface ColaboradorCreate {
  username: string;
  email: string;
  first_name?: string;
  last_name?: string;
  password: string;
  role_tipo: string;
}

export const adminAPI = {
  // ── Colaboradores ──
  getColaboradores: async (params: Record<string, string | number> = {}) => {
    const response = await api.get('/admin/colaboradores/', { params });
    return response.data;
  },

  getColaborador: async (id: number | string) => {
    const response = await api.get(`/admin/colaboradores/${id}/`);
    return response.data;
  },

  createColaborador: async (data: ColaboradorCreate) => {
    const response = await api.post('/admin/colaboradores/', data);
    return response.data;
  },

  updateColaborador: async (id: number | string, data: Partial<Colaborador>) => {
    const response = await api.patch(`/admin/colaboradores/${id}/`, data);
    return response.data;
  },

  resetPassword: async (id: number | string) => {
    const response = await api.post(`/admin/colaboradores/${id}/reset_password/`);
    return response.data;
  },

  ativarColaborador: async (id: number | string) => {
    const response = await api.post(`/admin/colaboradores/${id}/ativar/`);
    return response.data;
  },

  desativarColaborador: async (id: number | string) => {
    const response = await api.post(`/admin/colaboradores/${id}/desativar/`);
    return response.data;
  },

  getTemplate: async (role_tipo: string) => {
    const response = await api.get('/admin/colaboradores/template/', { params: { role_tipo } });
    return response.data;
  },

  // ── Auditoria ──
  getAuditoria: async (params: Record<string, string | number> = {}) => {
    const response = await api.get('/admin/auditoria/', { params });
    return response.data;
  },

  getAuditoriaPorColaborador: async (colaboradorId: number | string) => {
    const response = await api.get('/admin/auditoria/por_colaborador/', {
      params: { colaborador: colaboradorId },
    });
    return response.data;
  },

  exportarAuditoriaCsv: async (params: Record<string, string | number> = {}) => {
    const response = await api.get('/admin/auditoria/exportar_csv/', {
      params,
      responseType: 'blob',
    });
    return response.data;
  },
};
