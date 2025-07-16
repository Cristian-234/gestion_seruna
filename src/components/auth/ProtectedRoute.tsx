'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/hooks/useAuth';
import { Loader2 } from 'lucide-react';

interface ProtectedRouteProps {
  children: React.ReactNode;
  allowedRoles?: ('admin' | 'profesor' | 'estudiante' | 'propietario')[];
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
          case 'propietario':
            router.replace('/admin/dashboard');
            break;
          case 'profesor':
            router.replace('/teacher/dashboard');
            break;
          case 'estudiante':
            router.replace('/student/dashboard');
            break;
          default:
            router.replace('/login');
        }
      }
    }
  }, [isAuthenticated, isLoading, usuario, allowedRoles, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <Loader2 className="h-12 w-12 animate-spin text-primary" />
      </div>
    );
  }

  // If not authenticated or role not allowed, render nothing while redirecting
  if (!isAuthenticated || (allowedRoles && usuario && !allowedRoles.includes(usuario.rol))) {
    return (
        <div className="min-h-screen flex items-center justify-center bg-background">
            <Loader2 className="h-12 w-12 animate-spin text-primary" />
        </div>
    );
  }

  return <>{children}</>;
}