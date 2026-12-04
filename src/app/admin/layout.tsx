
import { SidebarProvider, Sidebar, SidebarInset } from '../../components/ui/sidebar';
import { AdminSidebar } from '../../components/layout/AdminSidebar';
import { AppHeader } from '../../components/layout/AppHeader';
import ProtectedRoute from '@/components/auth/ProtectedRoute';

export default function AdminLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <ProtectedRoute allowedRoles={['admin']}>
        <SidebarProvider defaultOpen={true}>
        <Sidebar variant="inset" collapsible="icon" side="left">
            <AdminSidebar />
        </Sidebar>
        <SidebarInset className="min-w-0">
            <AppHeader />
            <main className="flex-1 p-4 md:p-6 lg:p-8 animate-fade-in">
            {children}
            </main>
        </SidebarInset>
        </SidebarProvider>
    </ProtectedRoute>
  );
}
