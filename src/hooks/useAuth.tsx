
'use client';
import { useState, useEffect, createContext, useContext, ReactNode } from 'react';
import { useRouter } from 'next/navigation';

interface Usuario {
  id: number;
  identificador: string;
  correo: string;
  rol: 'admin' | 'profesor' | 'estudiante' | 'propietario' | 'inactivo';
  tema: 'claro' | 'oscuro';
  // Add more fields from 'estudiantes' or 'profesores' table if needed for display
  nombre?: string;
  primer_nombre?: string;
  url_avatar?: string;
}

interface AuthContextType {
  usuario: Usuario | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (correo: string, contrasena: string) => Promise<boolean>;
  logout: () => void;
  updateTheme: (tema: 'claro' | 'oscuro') => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function fetchUser(): Promise<Usuario | null> {
  try {
    const res = await fetch('/api/user/session');
    if (res.ok) {
      const data = await res.json();
      return data.user;
    }
    return null;
  } catch (error) {
    console.error("Error fetching user session:", error);
    return null;
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  // Verify if a user is saved in localStorage on load
  useEffect(() => {
    fetchUser().then(user => {
      setUsuario(user);
      setIsLoading(false);
    });
  }, []);

  const login = async (correo: string, contrasena: string): Promise<boolean> => {
    setIsLoading(true);
    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ correo, contrasena }),
      });

      const data = await response.json();

      if (response.ok) {
        setUsuario(data.usuario);
        
        switch (data.usuario.rol) {
          case 'admin':
          case 'propietario':
            router.push('/admin/dashboard');
            break;
          case 'profesor':
            router.push('/teacher/dashboard');
            break;
          case 'estudiante':
            router.push('/student/dashboard');
            break;
          default:
            router.push('/login');
        }
        
        return true;
      } else {
        throw new Error(data.error || 'Error al iniciar sesión');
      }
    } catch (error) {
      console.error('Error durante el login:', error);
      setIsLoading(false);
      throw error;
    }
  };

  const logout = async () => {
    try {
      await fetch('/api/logout', { method: 'POST' });
    } catch (error) {
        console.error("Logout API call failed", error);
    } finally {
        setUsuario(null);
        router.push('/login');
    }
  };

  const updateTheme = async (tema: 'claro' | 'oscuro') => {
    if (usuario) {
      try {
        const response = await fetch('/api/user/theme', {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ identificador: usuario.identificador, tema }),
        });

        if (response.ok) {
          const usuarioActualizado = { ...usuario, tema };
          setUsuario(usuarioActualizado);
        } else {
          console.error('Error al actualizar tema en la base de datos');
        }
      } catch (error) {
        console.error('Error al actualizar tema:', error);
      }
    }
  };

  const value: AuthContextType = {
    usuario,
    isAuthenticated: !!usuario,
    isLoading,
    login,
    logout,
    updateTheme,
  };
  
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth debe ser usado dentro de un AuthProvider');
  }
  return context;
}
