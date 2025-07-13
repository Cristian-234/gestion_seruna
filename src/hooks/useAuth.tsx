'use client';
import { useState, useEffect, createContext, useContext, ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';

interface Usuario {
  id: number;
  identificador: string;
  correo: string;
  rol: 'admin' | 'profesor' | 'estudiante' | 'propietario';
  tema: 'claro' | 'oscuro';
  // Add more fields from 'estudiantes' table if needed for display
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

export function AuthProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<Usuario | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const router = useRouter();

  // Verify if a user is saved in localStorage on load
  useEffect(() => {
    const usuarioGuardado = localStorage.getItem('user');
    if (usuarioGuardado) {
      try {
        setUsuario(JSON.parse(usuarioGuardado));
      } catch (error) {
        console.error('Error parsing stored user:', error);
        localStorage.removeItem('user');
      }
    }
    setIsLoading(false);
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
        // Fetch student details if the role is 'estudiante'
        let fullUsuario = data.usuario;
        if (data.usuario.rol === 'estudiante') {
            const studentRes = await fetch(`/api/estudiantes/${data.usuario.identificador}`);
            if(studentRes.ok) {
                const studentData = await studentRes.json();
                fullUsuario = { ...data.usuario, ...studentData };
            }
        }

        setUsuario(fullUsuario);
        localStorage.setItem('user', JSON.stringify(fullUsuario));
        
        setTimeout(() => {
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
        }, 500); // Shorter delay for better UX
        
        return true;
      } else {
        throw new Error(data.error || 'Error al iniciar sesión');
      }
    } catch (error) {
      console.error('Error durante el login:', error);
      setIsLoading(false);
      return false;
    }
  };

  const logout = () => {
    setUsuario(null);
    localStorage.removeItem('user');
    router.push('/login');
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
          localStorage.setItem('user', JSON.stringify(usuarioActualizado));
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
  
  if (isLoading && !usuario) {
    return (
      <div className="w-screen h-screen flex justify-center items-center">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    )
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth debe ser usado dentro de un AuthProvider');
  }
  return context;
}
