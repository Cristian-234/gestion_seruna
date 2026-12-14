import {
  Award, BookOpen, CalendarClock, CalendarDays, ClipboardCheck, ClipboardList,
  FileBarChart, FolderOpen, GraduationCap, Hourglass, LayoutGrid, Megaphone,
  QrCode, School, Settings, UserRoundCog, Users, Wallet, type LucideIcon,
} from 'lucide-react';

export const portals = {
  admin: { role: 'admin', label: 'Administración' },
  teacher: { role: 'docente', label: 'Docentes' },
  student: { role: 'estudiante', label: 'Estudiantes' },
  apoderado: { role: 'apoderado', label: 'Apoderados' },
} as const;

export type Portal = keyof typeof portals;
type NavLink = { href: string; label: string; icon: LucideIcon; priority?: true };
type NavGroup = { label?: string; links: NavLink[] };

export const portalNavigation: Record<Portal, NavGroup[]> = {
  admin: [
    { links: [{ href: '/admin/dashboard', label: 'Panel', icon: LayoutGrid }] },
    { label: 'Secretaría', links: [
      { href: '/admin/matriculas', label: 'Matrículas', icon: ClipboardList, priority: true },
      { href: '/admin/fichas', label: 'Fichas escolares', icon: FolderOpen },
      { href: '/admin/tesoreria', label: 'Tesorería', icon: Wallet, priority: true },
      { href: '/admin/reportes', label: 'Reportes', icon: FileBarChart },
    ] },
    { label: 'Gestión académica', links: [
      { href: '/admin/academico', label: 'Académico', icon: BookOpen },
      { href: '/admin/docentes', label: 'Docentes', icon: GraduationCap },
      { href: '/admin/asistencia-qr', label: 'Asistencia QR', icon: QrCode },
      { href: '/admin/convivencia', label: 'Convivencia', icon: ClipboardCheck },
    ] },
    { label: 'Institución', links: [
      { href: '/admin/news', label: 'Avisos institucionales', icon: Megaphone },
      { href: '/admin/users', label: 'Usuarios', icon: UserRoundCog },
      { href: '/admin/sections', label: 'Grados y secciones', icon: School },
      { href: '/admin/settings/school-year', label: 'Año escolar', icon: CalendarDays },
      { href: '/admin/settings', label: 'Institución', icon: Settings },
    ] },
  ],
  teacher: [{ links: [
    { href: '/teacher/dashboard', label: 'Resumen', icon: LayoutGrid },
    { href: '/teacher/courses', label: 'Mis cursos', icon: BookOpen, priority: true },
    { href: '/teacher/students', label: 'Mis estudiantes', icon: Users },
    { href: '/teacher/schedule', label: 'Mi horario', icon: CalendarClock },
    { href: '/teacher/registro-calificaciones', label: 'Registro de calificaciones', icon: Award, priority: true },
    { href: '/teacher/convivencia', label: 'Convivencia', icon: ClipboardList },
    { href: '/teacher/attendance', label: 'Mi asistencia', icon: ClipboardCheck },
    { href: '/teacher/leave', label: 'Licencia', icon: Hourglass },
    { href: '/teacher/news', label: 'Avisos', icon: Megaphone },
  ] }],
  student: [{ links: [
    { href: '/student/dashboard', label: 'Panel', icon: LayoutGrid },
    { href: '/student/courses', label: 'Mis cursos', icon: BookOpen, priority: true },
    { href: '/student/schedule', label: 'Horario', icon: CalendarClock },
    { href: '/student/grades', label: 'Mis notas', icon: Award, priority: true },
    { href: '/student/attendance', label: 'Mi asistencia', icon: ClipboardCheck },
    { href: '/student/news', label: 'Avisos', icon: Megaphone },
  ] }],
  apoderado: [],
};

export function activePortalLink(portal: Portal, pathname: string) {
  return portalNavigation[portal].flatMap(({ links }) => links)
    .filter(({ href }) => pathname === href || pathname.startsWith(href + '/'))
    .sort((a, b) => b.href.length - a.href.length)[0];
}
