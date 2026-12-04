
"use client";

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  SidebarHeader,
  SidebarContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarFooter,
} from '@/components/ui/sidebar';
import {
  LayoutGrid, 
  BookOpen,
  CalendarClock,
  Award,
  ClipboardCheck,
  Newspaper,
  Settings,
  LogOut,
  Hourglass,
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { initialConfig } from '@/lib/config';
import { cn } from '@/lib/utils';
import React from 'react';
import Image from 'next/image';
import insigniaImg from '@/recursos/insignia_excelencia.png';
import { useAuth } from '@/hooks/useAuth';

const navItems = [
  { href: '/student/dashboard', label: 'Panel', icon: LayoutGrid },
  { href: '/student/courses', label: 'Mis Cursos', icon: BookOpen },
  { href: '/student/schedule', label: 'Horario', icon: CalendarClock },
  { href: '/student/grades', label: 'Calificaciones', icon: Award },
  { href: '/student/attendance', label: 'Asistencia', icon: ClipboardCheck },
  { href: '/student/leave', label: 'Permisos', icon: Hourglass },
  { href: '/student/news', label: 'Avisos', icon: Newspaper },
];

const bottomNav = [
  { href: '/student/settings', label: 'Configuraciones', icon: Settings },
];

const NavItem = ({ href, label, icon: Icon }: { href: string; label: string; icon: React.ElementType }) => {
  const pathname = usePathname();
  const isActive = (href: string) => {
    if (href.endsWith('dashboard')) return pathname === href;
    return (pathname ?? '').startsWith(href);
  };

  return (
    <SidebarMenuItem className="relative">
      <SidebarMenuButton
        asChild
        isActive={isActive(href)}
        tooltip={{ children: label, className: "bg-card text-card-foreground border-border shadow-md" }}
        className="justify-start data-[active=true]:font-bold data-[active=true]:text-sidebar-accent-foreground"
      >
        <Link href={href}>
          <Icon className="h-6 w-6 shrink-0 text-sidebar-primary" />
          <span className="group-data-[collapsible=icon]:hidden">{label}</span>
        </Link>
      </SidebarMenuButton>
      <div 
        className={cn(
            "absolute left-0 top-1/2 h-0 w-1 -translate-y-1/2 rounded-r-full bg-sidebar-primary transition-all duration-200",
            isActive(href) ? "h-6" : "group-hover:h-4"
        )}
      />
    </SidebarMenuItem>
  );
};

export function StudentSidebar() {
  const schoolName = initialConfig.name;
  const { usuario, logout } = useAuth();
  
  const getInitials = (name: string = '') => {
    const names = name ? name.split(' ') : [];
    if (names.length > 1) {
      return `${names[0][0]}${names[1][0]}`;
    }
    return name.substring(0, 2);
  }

  return (
    <>
      <SidebarHeader className="p-4 border-b border-sidebar-border/60">
        <Link href="/student/dashboard" className="flex items-center gap-3 group/logo">
          <div className="relative w-8 h-10 shrink-0 drop-shadow transition-transform duration-300 group-hover/logo:scale-105">
            <Image
              src={insigniaImg}
              alt="Escudo Excelencia Seruna"
              fill
              className="object-contain"
              priority
            />
          </div>
          <div className="flex flex-col leading-tight group-data-[collapsible=icon]:hidden">
            <h1 className="text-base font-bold text-sidebar-foreground">
              Excelencia <span className="text-sidebar-primary">Seruna</span>
            </h1>
            <p className="text-[10px] uppercase tracking-wider text-sidebar-foreground/70 font-medium">
              Portal Estudiantil
            </p>
          </div>
        </Link>
      </SidebarHeader>
      
      <SidebarContent className="p-2">
        <SidebarMenu>
          {navItems.map((item) => (
            <NavItem key={item.href} {...item} />
          ))}
        </SidebarMenu>
      </SidebarContent>
      
      <SidebarFooter className="p-4 mt-auto border-t border-sidebar-border">
        <div className="flex items-center gap-3 group-data-[collapsible=icon]:justify-center">
          <Avatar className="h-9 w-9">
            <AvatarImage src={usuario?.url_avatar || undefined} alt={usuario?.nombre} data-ai-hint="student avatar" />
            <AvatarFallback>{getInitials(usuario?.nombre)}</AvatarFallback>
          </Avatar>
          <div className="group-data-[collapsible=icon]:hidden">
            <p className="text-sm font-medium text-sidebar-foreground">{usuario?.nombre}</p>
            <p className="text-xs text-muted-foreground">{usuario?.correo}</p>
          </div>
        </div>
        <Separator className="my-3 bg-sidebar-border" />
        <SidebarMenu>
           {bottomNav.map((item) => <NavItem key={item.href} {...item} />)}
             <SidebarMenuItem className="relative">
                <SidebarMenuButton
                  onClick={logout}
                  tooltip={{ children: 'Cerrar Sesión', className:"bg-destructive text-destructive-foreground border-border shadow-md" }}
                  className="justify-start hover:bg-destructive/10 hover:text-destructive group-data-[collapsible=icon]:bg-destructive/20 group-data-[collapsible=icon]:hover:bg-destructive/30 group-data-[collapsible=icon]:text-destructive"
                >
                  <LogOut className="h-6 w-6 shrink-0" />
                  <span className="group-data-[collapsible=icon]:hidden">Cerrar Sesión</span>
                </SidebarMenuButton>
                 <div className="absolute left-0 top-1/2 h-0 w-1 -translate-y-1/2 rounded-r-full bg-destructive transition-all duration-200 group-hover:h-4"/>
            </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
    </>
  );
}
