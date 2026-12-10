'use client';

import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { BookOpen, CalendarDays, ClipboardList, FileBarChart, FolderOpen, GraduationCap, LayoutGrid, LogOut, QrCode, School, Settings, UserRoundCog, Wallet } from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { SidebarContent, SidebarFooter, SidebarHeader, SidebarMenu, SidebarMenuButton, SidebarMenuItem } from '@/components/ui/sidebar';
import { useAuth } from '@/hooks/useAuth';
import insigniaImg from '@/recursos/insignia_excelencia.png';

const links = [
  { href: '/admin/dashboard', label: 'Panel', icon: LayoutGrid },
  { href: '/admin/matriculas', label: 'Matrículas', icon: ClipboardList },
  { href: '/admin/tesoreria', label: 'Tesorería', icon: Wallet },
  { href: '/admin/academico', label: 'Académico', icon: BookOpen },
  { href: '/admin/reportes', label: 'Reportes', icon: FileBarChart },
  { href: '/admin/asistencia-qr', label: 'Asistencia QR', icon: QrCode },
  { href: '/admin/convivencia', label: 'Convivencia', icon: ClipboardList },
  { href: '/admin/fichas', label: 'Fichas escolares', icon: FolderOpen },
  { href: '/admin/docentes', label: 'Docentes', icon: GraduationCap },
  { href: '/admin/users', label: 'Usuarios', icon: UserRoundCog },
  { href: '/admin/sections', label: 'Grados y secciones', icon: School },
  { href: '/admin/settings/school-year', label: 'Año escolar', icon: CalendarDays },
  { href: '/admin/settings', label: 'Institución', icon: Settings },
];

export function AdminSidebar() {
  const pathname = usePathname();
  const { usuario } = useAuth();
  return <>
    <SidebarHeader className="border-b border-sidebar-border/60 p-4">
      <Link href="/admin/dashboard" className="flex items-center gap-3">
        <span className="relative h-10 w-8 shrink-0"><Image src={insigniaImg} alt="Escudo Excelencia Seruna" fill className="object-contain" priority /></span>
        <span className="leading-tight group-data-[collapsible=icon]:hidden"><span className="block text-base font-bold">Excelencia Seruna</span><span className="text-[10px] uppercase tracking-wider text-sidebar-foreground/70">Administración</span></span>
      </Link>
    </SidebarHeader>
    <SidebarContent className="p-2">
      <p className="px-4 py-2 text-xs font-semibold uppercase text-sidebar-foreground/60 group-data-[collapsible=icon]:hidden">Gestión escolar</p>
      <SidebarMenu>{links.map(({ href, label, icon: Icon }) => {
        const active = pathname === href || (['/admin/tesoreria', '/admin/reportes'].includes(href) && pathname?.startsWith(href + '/'));
        return <SidebarMenuItem key={href}>
          <SidebarMenuButton asChild isActive={active} tooltip={label}>
            <Link href={href}><Icon className="h-5 w-5 shrink-0" /><span className="group-data-[collapsible=icon]:hidden">{label}</span></Link>
          </SidebarMenuButton>
        </SidebarMenuItem>;
      })}</SidebarMenu>
    </SidebarContent>
    <SidebarFooter className="mt-auto border-t border-sidebar-border p-4">
      <div className="flex items-center gap-3 group-data-[collapsible=icon]:justify-center">
        <Avatar className="h-9 w-9"><AvatarImage src={usuario?.avatar_url || undefined} alt={usuario?.nombre || 'Administrador'} /><AvatarFallback>{usuario?.nombre?.slice(0, 1) ?? 'A'}</AvatarFallback></Avatar>
        <div className="min-w-0 group-data-[collapsible=icon]:hidden"><p className="truncate text-sm font-medium">{usuario?.nombre} {usuario?.apellidos}</p><p className="truncate text-xs text-muted-foreground">{usuario?.email}</p></div>
      </div>
      <Separator className="my-3" />
      <SidebarMenu><SidebarMenuItem><SidebarMenuButton asChild tooltip="Cerrar sesión"><Link href="/logout"><LogOut className="h-5 w-5 shrink-0" /><span className="group-data-[collapsible=icon]:hidden">Cerrar sesión</span></Link></SidebarMenuButton></SidebarMenuItem></SidebarMenu>
    </SidebarFooter>
  </>;
}
