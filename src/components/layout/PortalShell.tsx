import type { ReactNode } from 'react';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import { Sidebar, SidebarProvider } from '@/components/ui/sidebar';
import { AppHeader } from './AppHeader';
import { PortalSidebar } from './PortalSidebar';
import { portals, type Portal } from './portal-navigation';

export function PortalShell({ portal, children }: { portal: Portal; children: ReactNode }) {
  const content = (
    <div className="flex min-h-svh min-w-0 flex-1 flex-col bg-background">
      <AppHeader portal={portal} />
      <main className="mx-auto w-full max-w-screen-2xl flex-1 px-4 py-5 sm:px-6 sm:py-6 lg:px-8 print:p-0">
        {children}
      </main>
    </div>
  );
  return (
    <ProtectedRoute allowedRoles={[portals[portal].role]}>
      {portal === 'apoderado' ? content : (
        <SidebarProvider className="print:block [&>.peer]:print:hidden">
          <Sidebar collapsible="icon">
            <PortalSidebar portal={portal} />
          </Sidebar>
          {content}
        </SidebarProvider>
      )}
    </ProtectedRoute>
  );
}
