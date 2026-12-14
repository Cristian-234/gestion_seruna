'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef } from 'react';
import { LogOut, X } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { SheetDescription, SheetTitle } from '@/components/ui/sheet';
import {
  SidebarContent, SidebarFooter, SidebarGroup, SidebarGroupLabel, SidebarHeader,
  SidebarMenu, SidebarMenuButton, SidebarMenuItem, useSidebar,
} from '@/components/ui/sidebar';
import { useAuth } from '@/hooks/useAuth';
import { initialConfig } from '@/lib/config';
import { PortalBrand } from './PortalBrand';
import { NavigationPending } from './NavigationPending';
import { activePortalLink, portalNavigation, portals, type Portal } from './portal-navigation';

export function PortalSidebar({ portal }: { portal: Exclude<Portal, 'apoderado'> }) {
  const pathname = usePathname() ?? '';
  const { usuario, logout } = useAuth();
  const { isMobile, setOpenMobile } = useSidebar();
  const previousPath = useRef(pathname);
  useEffect(() => {
    if (previousPath.current !== pathname && isMobile) setOpenMobile(false);
    previousPath.current = pathname;
  }, [pathname, isMobile, setOpenMobile]);
  const active = activePortalLink(portal, pathname);
  const name = [usuario?.nombre, usuario?.apellidos].filter(Boolean).join(' ');
  const initials = [usuario?.nombre?.[0], usuario?.apellidos?.[0]].filter(Boolean).join('');

  return (
    <>
      <SidebarHeader className="min-h-16 flex-row items-center justify-between border-b border-sidebar-border px-4 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
        {isMobile && <>
          <SheetTitle className="sr-only">Menú de {portals[portal].label.toLowerCase()}</SheetTitle>
          <SheetDescription className="sr-only">Secciones de {initialConfig.name}</SheetDescription>
        </>}
        <PortalBrand portal={portal} sidebar onNavigate={() => { if (isMobile) setOpenMobile(false); }} />
        {isMobile && <Button variant="ghost" size="icon" aria-label="Cerrar menú"
          className="shrink-0 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          onClick={() => setOpenMobile(false)}><X aria-hidden="true" /></Button>}
      </SidebarHeader>
      <SidebarContent className="gap-0 py-2 group-data-[collapsible=icon]:overflow-y-auto">
        <nav aria-label={`Menú de ${portals[portal].label.toLowerCase()}`}>
          {portalNavigation[portal].map(({ label, links }) => (
            <SidebarGroup key={label ?? 'principal'} className="py-1">
              {label && <SidebarGroupLabel className="h-7 text-sidebar-foreground/75 group-data-[collapsible=icon]:hidden">{label}</SidebarGroupLabel>}
              <SidebarMenu>
                {links.map(({ href, icon: Icon, label, priority }) => (
                  <SidebarMenuItem key={href}>
                    <SidebarMenuButton asChild tooltip={label} isActive={active?.href === href}
                      className="min-h-9 gap-2.5 rounded-md text-left [&>span:last-child]:whitespace-normal data-[active=true]:font-semibold">
                      <Link href={href} prefetch={priority} aria-label={label}
                        aria-current={pathname === href ? 'page' : active?.href === href ? 'location' : undefined}
                        onNavigate={() => { if (isMobile && pathname === href) setOpenMobile(false); }}>
                        <Icon aria-hidden="true" />
                        <span className="group-data-[collapsible=icon]:hidden">{label}</span>
                        <NavigationPending />
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroup>
          ))}
        </nav>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border">
        <div className="flex min-w-0 items-center gap-2 px-1 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          <Avatar className="h-8 w-8 shrink-0">
            <AvatarImage src={usuario?.avatar_url ?? undefined} alt="" />
            <AvatarFallback className="bg-sidebar-accent text-sidebar-accent-foreground">{initials || 'ES'}</AvatarFallback>
          </Avatar>
          <div className="min-w-0 group-data-[collapsible=icon]:hidden">
            <p className="truncate text-sm font-medium" title={name}>{name}</p>
            <p className="truncate text-xs text-sidebar-foreground/75" title={usuario?.email}>{usuario?.email}</p>
          </div>
        </div>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton onClick={() => void logout()} tooltip="Cerrar sesión" aria-label="Cerrar sesión">
              <LogOut aria-hidden="true" /><span className="group-data-[collapsible=icon]:hidden">Cerrar sesión</span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </>
  );
}
