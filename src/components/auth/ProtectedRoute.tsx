'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2 } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: ('admin' | 'docente' | 'estudiante' | 'apoderado')[];
}

export default function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { usuario, isAuthenticated, isLoading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!isLoading) {
      if (!isAuthenticated) {
        router.replace('/login');
        return;
      }

      if (allowedRoles && usuario && !allowedRoles.includes(usuario.rol)) {
        // Redirect based on the user's actual role if they try to access a forbidden page
        switch (usuario.rol) {
          case 'admin':
            router.replace('/admin/dashboard');
            break;
          case 'docente':
            router.replace('/teacher/dashboard');
            break;
          case 'estudiante':
            router.replace('/student/dashboard');
            break;
          case 'apoderado':
            router.replace('/apoderado/dashboard');
            break;
          default:
            router.replace('/login');
        }
      }
    }
  }, [isAuthenticated, isLoading, usuario, allowedRoles, router]);

  if (isLoading) {
    return <div className="flex min-h-[40vh] items-center justify-center" role="status" aria-label="Verificando sesión"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }

  if (!isAuthenticated || (allowedRoles && usuario && !allowedRoles.includes(usuario.rol))) {
    // Render nothing while redirecting to avoid flashing content.
    // A minimal loader could be used here if preferred, but for instant feel, null is better.
    return null;
  }


  return <>{children}</>;
}
