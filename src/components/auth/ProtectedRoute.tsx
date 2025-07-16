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

  // If loading, or not authenticated, or role not allowed, render children but the useEffect will handle redirection.
  // This prevents the loading screen from showing.
  if (isLoading) {
    return <>{children}</>;
  }

  if (!isAuthenticated || (allowedRoles && usuario && !allowedRoles.includes(usuario.rol))) {
    // Render nothing while redirecting to avoid flashing content.
    // A minimal loader could be used here if preferred, but for instant feel, null is better.
    return null;
  }


  return <>{children}</>;
}
