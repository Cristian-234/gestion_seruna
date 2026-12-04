import ProtectedRoute from '@/components/auth/ProtectedRoute';

export default function GuardianLayout({ children }: { children: React.ReactNode }) {
  return <ProtectedRoute allowedRoles={['apoderado']}>{children}</ProtectedRoute>;
}
