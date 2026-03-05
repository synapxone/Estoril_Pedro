import axios from 'axios';
import Cookies from 'js-cookie';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000/api';

// Base URL for media files (without /api)
export const MEDIA_BASE = process.env.NEXT_PUBLIC_MEDIA_BASE || 'http://localhost:8000';

const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const COOKIE_OPTIONS: Cookies.CookieAttributes = {
  sameSite: 'Strict' as const,
  ...(IS_PRODUCTION && { secure: true }),
};

// Criar instância do axios com configuração base
const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor para adicionar token JWT em cada pedido
api.interceptors.request.use(
  (config) => {
    const token = Cookies.get('access_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Interceptor para refresh token automático
api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;

    // Se erro 401 e ainda não tentou refresh
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshToken = Cookies.get('refresh_token');
        const response = await axios.post(`${API_URL}/token/refresh/`, {
          refresh: refreshToken,
        });

        const { access } = response.data;
        Cookies.set('access_token', access, COOKIE_OPTIONS);

        // Retry pedido original com novo token
        originalRequest.headers.Authorization = `Bearer ${access}`;
        return api(originalRequest);
      } catch (refreshError) {
        // Refresh falhou, limpar tokens e redirecionar para login
        Cookies.remove('access_token');
        Cookies.remove('refresh_token');
        window.location.href = '/login';
        return Promise.reject(refreshError);
      }
    }

    return Promise.reject(error);
  }
);

// Funções de autenticação
export const authAPI = {
  login: async (username: string, password: string) => {
    const response = await axios.post(`${API_URL}/token/`, {
      username,
      password,
    });
    const { access, refresh } = response.data;
    Cookies.set('access_token', access, COOKIE_OPTIONS);
    Cookies.set('refresh_token', refresh, COOKIE_OPTIONS);
    return response.data;
  },

  logout: async () => {
    const refresh = Cookies.get('refresh_token');
    if (refresh) {
      try {
        await api.post('/token/logout/', { refresh });
      } catch { /* token may already be expired */ }
    }
    Cookies.remove('access_token');
    Cookies.remove('refresh_token');
  },

  getCurrentUser: async () => {
    const response = await api.get('/accounts/profiles/me/');
    return response.data;
  },
};

// Funções para Agenciados
export const agenciadosAPI = {
  getAll: async (params: Record<string, unknown> = {}) => {
    const response = await api.get('/talents/agenciados/', { params });
    return response.data;
  },

  getById: async (id: number | string) => {
    const response = await api.get(`/talents/agenciados/${id}/`);
    return response.data;
  },

  create: async (data: FormData | Record<string, unknown>) => {
    const response = await api.post('/talents/agenciados/', data, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  update: async (id: number | string, data: FormData | Record<string, unknown>) => {
    const response = await api.put(`/talents/agenciados/${id}/`, data, {
      headers: {
        'Content-Type': 'multipart/form-data',
      },
    });
    return response.data;
  },

  patch: async (id: number | string, data: Record<string, unknown>) => {
    const response = await api.patch(`/talents/agenciados/${id}/`, data);
    return response.data;
  },

  patchForm: async (id: number | string, data: FormData) => {
    const response = await api.patch(`/talents/agenciados/${id}/`, data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },

  delete: async (id: number | string) => {
    const response = await api.delete(`/talents/agenciados/${id}/`);
    return response.data;
  },

  getStats: async () => {
    const response = await api.get('/talents/agenciados/stats/');
    return response.data;
  },

  getAniversarios: async () => {
    const response = await api.get('/talents/agenciados/aniversarios/');
    return response.data;
  },

  getPropostas: async (id: number | string) => {
    const response = await api.get(`/talents/agenciados/${id}/propostas/`);
    return response.data;
  },

  getDiasPorFaturar: async (id: number | string) => {
    const response = await api.get(`/talents/agenciados/${id}/dias-por-faturar/`);
    return response.data;
  },

  enviarEmail: async (
    assunto: string,
    mensagem: string,
    agenciado_ids?: number[],
  ) => {
    const body: Record<string, unknown> = { assunto, mensagem };
    if (agenciado_ids && agenciado_ids.length > 0) body.agenciado_ids = agenciado_ids;
    const response = await api.post('/talents/agenciados/enviar_email/', body);
    return response.data;
  },

  enviarEmailFinanceiro: async (
    id: number | string,
    dias_selecionados: {
      proposta_id: number | null;
      proposta_nome: string;
      dia_filmagem_id: number;
      data_filmagem: string | null;
      valor: number;
      horas_extra: number;
    }[],
  ) => {
    const response = await api.post(`/talents/agenciados/${id}/email-financeiro/`, { dias_selecionados });
    return response.data;
  },

  getEmails: async (id: number | string, params: Record<string, unknown> = {}) => {
    const response = await api.get(`/talents/agenciados/${id}/emails/`, { params });
    return response.data;
  },
};

// Funções para Propostas
export const propostasAPI = {
  getAll: async (params: Record<string, unknown> = {}) => {
    const response = await api.get('/proposals/propostas/', { params });
    return response.data;
  },

  getById: async (id: number | string) => {
    const response = await api.get(`/proposals/propostas/${id}/`);
    return response.data;
  },

  create: async (data: Record<string, unknown>) => {
    const response = await api.post('/proposals/propostas/', data);
    return response.data;
  },

  update: async (id: number | string, data: Record<string, unknown>) => {
    const response = await api.patch(`/proposals/propostas/${id}/`, data);
    return response.data;
  },

  delete: async (id: number | string) => {
    const response = await api.delete(`/proposals/propostas/${id}/`);
    return response.data;
  },

  addDiaFilmagem: async (id: number | string, data: Record<string, unknown>) => {
    const response = await api.post(`/proposals/propostas/${id}/add_dia_filmagem/`, data);
    return response.data;
  },

  financeiro: async (id: number | string) => {
    const response = await api.get(`/proposals/propostas/${id}/financeiro/`);
    return response.data;
  },

};

// Funções para Dias de Filmagem
export const diasFilmagemAPI = {
  update: async (id: number | string, data: Record<string, unknown>) => {
    const response = await api.patch(`/proposals/dias-filmagem/${id}/`, data);
    return response.data;
  },

  delete: async (id: number | string) => {
    await api.delete(`/proposals/dias-filmagem/${id}/`);
  },

  addAgenciadoHoraExtra: async (diaId: number | string, data: { user_info: number; numero_horas_extra: number; valor_hora_extra: number }) => {
    const response = await api.post(`/proposals/dias-filmagem/${diaId}/add_agenciado_hora_extra/`, data);
    return response.data;
  },

  addCrowdHoraExtra: async (diaId: number | string, data: { user_info: number; numero_horas_extra: number; valor_hora_extra: number }) => {
    const response = await api.post(`/proposals/dias-filmagem/${diaId}/add_crowd_hora_extra/`, data);
    return response.data;
  },
};

// Horas Extra
export const horasExtraAPI = {
  deleteAgenciado: async (id: number | string) => {
    await api.delete(`/proposals/agenciados-hora-extra/${id}/`);
  },
  deleteCrowd: async (id: number | string) => {
    await api.delete(`/proposals/crowds-hora-extra/${id}/`);
  },
};

// Funções para Pagamentos Efetuados
export const pagamentosAPI = {
  getAll: async (params: Record<string, unknown> = {}) => {
    const response = await api.get('/talents/pagamentos/', { params });
    return response.data;
  },

  getStats: async () => {
    const response = await api.get('/talents/pagamentos/stats/');
    return response.data;
  },

  create: async (data: Record<string, unknown>) => {
    const response = await api.post('/talents/pagamentos/', data);
    return response.data;
  },
};

// Funções para WhatsApp
export const whatsappAPI = {
  enviarDia: async (data: {
    proposta_id: number;
    dia_filmagem_id: number;
    template_sid?: string;
    variaveis?: Record<string, string>;
    modo_envio?: string;
    modelo_id?: number;
    texto_mensagem?: string;
    grupo_destinatarios?: string;
    variaveis_manuais?: Record<string, string>;
    template_nome?: string;
    mensagem?: string;
    data_retorno?: string;
  }) => {
    const response = await api.post('/whatsapp/enviar-dia/', data);
    return response.data;
  },

  getMensagens: async (params: { proposta_id?: number; dia_filmagem_id?: number; agenciado_id?: number }) => {
    const response = await api.get('/whatsapp/mensagens/', { params });
    return response.data;
  },

  getRespostas: async (params: { proposta_id: number; dia_filmagem_id?: number }) => {
    const response = await api.get('/whatsapp/respostas/', { params });
    return response.data;
  },

  // Modelos de Mensagem
  getModelos: async () => {
    const response = await api.get('/whatsapp/modelos/');
    return response.data;
  },
  createModelo: async (data: { nome: string; conteudo: string; is_oficial: boolean; meta_template_name?: string }) => {
    const response = await api.post('/whatsapp/modelos/', data);
    return response.data;
  },
  updateModelo: async (id: number, data: Partial<{ nome: string; conteudo: string; is_oficial: boolean; meta_template_name: string }>) => {
    const response = await api.patch(`/whatsapp/modelos/${id}/`, data);
    return response.data;
  },
  deleteModelo: async (id: number) => {
    await api.delete(`/whatsapp/modelos/${id}/`);
  },

  // Webhook Config
  getWebhookConfig: async () => {
    const response = await api.get('/whatsapp/webhook-config/');
    return response.data;
  },
  updateWebhookConfig: async (data: { url: string }) => {
    const response = await api.put('/whatsapp/webhook-config/', data);
    return response.data;
  },

  // Variaveis
  getVariaveis: async (params: { proposta_id: number; dia_filmagem_id: number }) => {
    const response = await api.get('/whatsapp/variaveis/', { params });
    return response.data;
  },

  // Templates WhatsApp (Meta templates)
  getTemplates: async () => {
    const response = await api.get('/whatsapp/templates/');
    return response.data;
  },
  createTemplate: async (data: { nome: string; descricao?: string; ativo?: boolean }) => {
    const response = await api.post('/whatsapp/templates/', data);
    return response.data;
  },
  updateTemplate: async (id: number, data: Partial<{ nome: string; descricao: string; ativo: boolean }>) => {
    const response = await api.patch(`/whatsapp/templates/${id}/`, data);
    return response.data;
  },
  deleteTemplate: async (id: number) => {
    await api.delete(`/whatsapp/templates/${id}/`);
  },
};

// Funções para Faturas do Cliente
export const faturasClienteAPI = {
  getAll: async (proposta_id: number | string) => {
    const response = await api.get('/proposals/faturas-cliente/', { params: { proposta_id } });
    return response.data;
  },

  create: async (data: Record<string, unknown>) => {
    const response = await api.post('/proposals/faturas-cliente/', data);
    return response.data;
  },

  update: async (id: number | string, data: Record<string, unknown>) => {
    const response = await api.patch(`/proposals/faturas-cliente/${id}/`, data);
    return response.data;
  },

  delete: async (id: number | string) => {
    await api.delete(`/proposals/faturas-cliente/${id}/`);
  },
};

// Funções para Tenants
export const tenantsAPI = {
  getAll: async () => {
    const response = await api.get('/accounts/tenants/');
    return response.data;
  },

  getStats: async (id: number | string) => {
    const response = await api.get(`/accounts/tenants/${id}/stats/`);
    return response.data;
  },
};

// Funções para Emails (histórico)
export const emailsAPI = {
  getHistorico: async (params: Record<string, unknown> = {}) => {
    const response = await api.get('/talents/emails/historico/', { params });
    return response.data;
  },
};

// Funções para Website (autenticado)
export const websiteAPI = {
  // Projetos
  getProjetos: async (params: Record<string, unknown> = {}) => {
    const response = await api.get('/website/projetos/', { params });
    return response.data;
  },
  getProjetoById: async (id: number | string) => {
    const response = await api.get(`/website/projetos/${id}/`);
    return response.data;
  },
  createProjeto: async (data: Record<string, unknown>) => {
    const response = await api.post('/website/projetos/', data);
    return response.data;
  },
  updateProjeto: async (id: number | string, data: Record<string, unknown>) => {
    const response = await api.patch(`/website/projetos/${id}/`, data);
    return response.data;
  },
  deleteProjeto: async (id: number | string) => {
    await api.delete(`/website/projetos/${id}/`);
  },
  toggleDestaque: async (id: number | string) => {
    const response = await api.post(`/website/projetos/${id}/toggle_destaque/`);
    return response.data;
  },
  toggleGaleria: async (id: number | string) => {
    const response = await api.post(`/website/projetos/${id}/toggle_galeria/`);
    return response.data;
  },
  uploadImagem: async (projetoId: number | string, data: FormData) => {
    const response = await api.post(`/website/projetos/${projetoId}/imagens/`, data, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },
  deleteImagem: async (projetoId: number | string, imagemId: number | string) => {
    await api.delete(`/website/projetos/${projetoId}/imagens/?imagem_id=${imagemId}`);
  },
  updateImagem: async (projetoId: number | string, data: Record<string, unknown>) => {
    const response = await api.patch(`/website/projetos/${projetoId}/imagens/`, data);
    return response.data;
  },

  // Mensagens
  getMensagens: async (params: Record<string, unknown> = {}) => {
    const response = await api.get('/website/mensagens/', { params });
    return response.data;
  },
  updateMensagem: async (id: number | string, data: Record<string, unknown>) => {
    const response = await api.patch(`/website/mensagens/${id}/`, data);
    return response.data;
  },
  marcarLida: async (id: number | string) => {
    const response = await api.post(`/website/mensagens/${id}/marcar_lida/`);
    return response.data;
  },
};

// Funções para Website (público — sem auth)
export const websitePublicAPI = {
  getDestaque: async () => {
    const response = await axios.get(`${API_URL}/website/projetos/destaque/`);
    return response.data;
  },
  getGaleria: async () => {
    const response = await axios.get(`${API_URL}/website/projetos/galeria/`);
    return response.data;
  },
  getAtivos: async () => {
    const response = await axios.get(`${API_URL}/website/projetos/ativos/`);
    return response.data;
  },
  enviarContacto: async (data: { nome: string; email: string; telefone?: string; assunto: string; mensagem: string }) => {
    const response = await axios.post(`${API_URL}/website/contacto/`, data);
    return response.data;
  },
};

export default api;