'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut } from 'lucide-react';
import {
  Breadcrumb, BreadcrumbItem, BreadcrumbLink, BreadcrumbList, BreadcrumbPage, BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/common/ThemeToggle';
import { TaskNotices } from '@/components/common/TaskNotices';
import { useAuth } from '@/hooks/useAuth';
import { PortalBrand } from './PortalBrand';
import { activePortalLink, type Portal } from './portal-navigation';

const nestedLabels: Record<string, string> = {
  documentos: 'Documentos individuales',
  entregas: 'Entregas',
  licencias: 'Licencias',
  morosidad: 'Morosidad',
  planilla: 'Planilla docente',
  tasks: 'Tareas',
};

export function AppHeader({ portal }: { portal: Portal }) {
  const pathname = usePathname() ?? '';
  const { logout } = useAuth();
  const active = activePortalLink(portal, pathname);
  const dashboard = `/${portal}/dashboard`;
  const homeLabel = portal === 'teacher' ? 'Resumen' : 'Panel';
  const nested = active && pathname !== active.href;
  const detailLabel = nestedLabels[pathname.split('/').filter(Boolean).at(-1) ?? ''] ?? 'Detalle';
  const label = active ? (nested ? detailLabel : active.label) : homeLabel;

  return (
    <header className="sticky top-0 z-30 border-b bg-background print:hidden">
      <div className="mx-auto flex h-16 max-w-screen-2xl items-center gap-2 px-4 sm:gap-3 sm:px-6 lg:px-8">
        {portal === 'apoderado' ? <PortalBrand portal={portal} /> : (
          <>
            <SidebarTrigger aria-label="Mostrar u ocultar el menú" title="Menú" className="h-9 w-9 shrink-0" />
            <span className="min-w-0 truncate text-sm font-medium sm:hidden">{label}</span>
            <Breadcrumb className="hidden min-w-0 sm:block">
              <BreadcrumbList className="gap-y-0">
                {active && active.href !== dashboard && (
                  <>
                    <BreadcrumbItem><BreadcrumbLink asChild><Link href={dashboard}>{homeLabel}</Link></BreadcrumbLink></BreadcrumbItem>
                    <BreadcrumbSeparator />
                  </>
                )}
                {nested && (
                  <>
                    <BreadcrumbItem><BreadcrumbLink asChild><Link href={active.href}>{active.label}</Link></BreadcrumbLink></BreadcrumbItem>
                    <BreadcrumbSeparator />
                  </>
                )}
                <BreadcrumbItem><BreadcrumbPage className="font-medium">{label}</BreadcrumbPage></BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </>
        )}
        <div className="ml-auto flex shrink-0 items-center gap-2">
          <ThemeToggle />
          {portal === 'teacher' && <TaskNotices role="docente" />}
          {portal === 'student' && <TaskNotices role="estudiante" />}
          {portal === 'apoderado' && (
            <Button variant="outline" size="icon" aria-label="Cerrar sesión" title="Cerrar sesión" onClick={() => void logout()}>
              <LogOut aria-hidden="true" />
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
