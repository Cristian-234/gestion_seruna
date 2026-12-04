'use client';

import { useState, useEffect, createContext, useContext, ReactNode } from 'react';
import { useRouter } from 'next/navigation';

export type UserRole = 'admin' | 'docente' | 'estudiante' | 'apoderado';

export interface Usuario {
  id: number;
  nombre: string;
  apellidos: string;
  email: string;
  rol: UserRole;
  avatar_url: string | null;
  profileId: number | null;
  identificador: string;
  primer_nombre: string;
  correo: string;
  url_avatar: string | null;
}

interface AuthContextType {
  usuario: Usuario | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<boolean>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function fetchUser(): Promise<Usuario | null> {
  try {
    const res = await fetch('/api/user/session');
    if (!res.ok) return null;
    const data = await res.json();
    return data.user as Usuario;
  } catch (error) {
    console.error('Error fetching user session:', error);
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  useEffect(() => {
    fetchUser().then(setUsuario).finally(() => setIsLoading(false));
  }, []);

  const login = async (email: string, password: string) => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Error al iniciar sesión');
      setUsuario(data.usuario as Usuario);
      setIsLoading(false);
      const paths: Record<UserRole, string> = {
        admin: '/admin/dashboard',
        docente: '/teacher/dashboard',
        estudiante: '/student/dashboard',
        apoderado: '/apoderado/dashboard',
      };
      router.push(paths[data.usuario.rol as UserRole]);
      return true;
    } catch (error) {
      setIsLoading(false);
      throw error;
    }
  };

  const logout = async () => {
    try {
      await fetch('/api/logout', { method: 'POST' });
    } finally {
      setUsuario(null);
      router.push('/login');
    }
  };

  return (
    <AuthContext.Provider value={{ usuario, isAuthenticated: !!usuario, isLoading, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth debe ser usado dentro de un AuthProvider');
  return context;
}
