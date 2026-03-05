'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { authAPI } from '@/lib/api';
import Cookies from 'js-cookie';

interface Permissoes {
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

interface User {
  id: number;
  user: {
    username: string;
    email: string;
    first_name: string;
    last_name: string;
  };
  tenant: number;
  tenant_nome: string;
  role: string;
  permissoes: Permissoes;
}

interface AuthContextType {
  user: User | null;
  login: (username: string, password: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  loading: boolean;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  login: async () => ({ success: false }),
  logout: () => {},
  loading: true,
});

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const token = Cookies.get('access_token');
      if (token) {
        const userData = await authAPI.getCurrentUser();
        setUser(userData);
      }
    } catch (error) {
      console.error('Erro ao verificar autenticação:', error);
      Cookies.remove('access_token');
      Cookies.remove('refresh_token');
    } finally {
      setLoading(false);
    }
  };

  const login = async (username: string, password: string) => {
    try {
      await authAPI.login(username, password);
      const userData = await authAPI.getCurrentUser();
      setUser(userData);
      router.push('/dashboard');
      return { success: true };
    } catch (error: unknown) {
      const axiosError = error as { response?: { data?: { detail?: string } } };
      return {
        success: false,
        error: axiosError.response?.data?.detail || 'Erro ao fazer login',
      };
    }
  };

  const logout = () => {
    authAPI.logout();
    setUser(null);
    router.push('/login');
  };

  return (
    <AuthContext.Provider value={{ user, login, logout, loading }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);