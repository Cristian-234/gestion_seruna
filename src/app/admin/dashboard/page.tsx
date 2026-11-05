
'use client';

import * as React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import insigniaImg from '@/recursos/insignia_excelencia.png';
import { PageTitle } from "@/components/common/PageTitle";
import { SimpleMetricCard } from "@/components/dashboard/SimpleMetricCard";
import { mockReminders, mockRecentActivities, type Reminder } from "@/lib/mockData";
import { 
  Users, Bookmark, Newspaper, StickyNote, Filter, Plus, Info, Trash2, LayoutGrid,
  UserPlus as UserPlusIcon, ClipboardEdit as ClipboardEditIcon, CalendarPlus as CalendarPlusIcon, Megaphone as MegaphoneIcon, FileText as FileTextIcon, MoreHorizontal, Loader2
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { es } from "date-fns/locale";
import { DailyAttendanceCalendar } from "@/components/dashboard/DailyAttendanceCalendar";
import { cn } from "@/lib/utils";
import type { RecentActivity } from "@/lib/mockData";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useNotices, type Notice } from '@/hooks/useNotices';
import { useTeachers } from '@/hooks/useTeachers';
import { useStudents } from '@/hooks/useStudents';
import { useCourses } from '@/hooks/useCourses';


const noticeStatusColors: Record<string, string> = {
   urgente: "bg-red-500",
   informativo: "bg-blue-500",
   normal: "bg-green-500",
   advertencia: "bg-yellow-500",
};

const activityIconMap: Record<RecentActivity["icon"], React.ElementType> = {
  UserPlus: UserPlusIcon,
  ClipboardEdit: ClipboardEditIcon,
  CalendarPlus: CalendarPlusIcon,
  Megaphone: MegaphoneIcon,
  FileText: FileTextIcon,
};

const activityIconColor: Record<RecentActivity["icon"], string> = {
  UserPlus: "bg-blue-100 dark:bg-blue-500/30 text-blue-500 dark:text-blue-300",
  ClipboardEdit: "bg-yellow-100 dark:bg-yellow-500/30 text-yellow-500 dark:text-yellow-300",
  CalendarPlus: "bg-green-100 dark:bg-green-500/30 text-green-500 dark:text-green-300",
  Megaphone: "bg-purple-100 dark:bg-purple-500/30 text-purple-500 dark:text-purple-300",
  FileText: "bg-indigo-100 dark:bg-indigo-500/30 text-indigo-500 dark:text-indigo-300",
}


export default function DashboardPage() {
  const [reminders, setReminders] = React.useState<Reminder[]>(mockReminders);
  const [isReminderDialogOpen, setIsReminderDialogOpen] = React.useState(false);
  const [newReminderText, setNewReminderText] = React.useState('');
  const [newReminderColor, setNewReminderColor] = React.useState('hsl(var(--primary))');
  
  const { notices, loading: isLoadingNotices, getNotices } = useNotices();
  const { teachers, loading: isLoadingTeachers } = useTeachers();
  const { students, loading: isLoadingStudents } = useStudents();
  const { courses, loading: isLoadingCourses } = useCourses();

  React.useEffect(() => {
    getNotices();
  }, [getNotices]);

  const handleAddReminder = (e: React.FormEvent) => {
      e.preventDefault();
      if (!newReminderText.trim()) return;

      const newReminder: Reminder = {
          id: `R${Date.now()}`,
          text: newReminderText,
          color: newReminderColor,
      };
      setReminders(prev => [newReminder, ...prev]);
      setNewReminderText('');
      setNewReminderColor('hsl(var(--primary))');
      setIsReminderDialogOpen(false);
  };

  const handleDeleteReminder = (id: string) => {
      setReminders(prev => prev.filter(r => r.id !== id));
  };
  
  const reminderColors = ['hsl(var(--primary))', 'hsl(var(--accent))', 'hsl(var(--destructive))', 'hsl(var(--chart-3))'];

  return (
      <div className="space-y-6 md:space-y-8">
        {/* Banner Institucional Superior */}
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-primary via-primary/95 to-primary/80 text-white p-6 md:p-8 shadow-xl border border-primary/20 animate-fade-in">
          <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="relative w-14 h-18 md:w-16 md:h-20 shrink-0 drop-shadow-xl bg-white/10 p-2 rounded-xl border border-accent/40">
                <Image
                  src={insigniaImg}
                  alt="Insignia Excelencia Seruna"
                  fill
                  className="object-contain"
                  priority
                />
              </div>
              <div>
                <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-accent text-accent-foreground text-xs font-bold uppercase tracking-wider mb-1.5 shadow-sm">
                  Sede Principal Juliaca • Sede Puno
                </div>
                <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight">
                  Colegio y Academia Excelencia Seruna
                </h1>
                <p className="text-xs md:text-sm text-white/80 mt-1">
                  Panel de Control Administrativo • Oficina de Tecnologías de la Información
                </p>
              </div>
            </div>
            
            <div className="flex items-center gap-3 self-stretch md:self-auto justify-end">
              <div className="bg-black/20 backdrop-blur-md px-4 py-2 rounded-xl border border-white/10 text-right">
                <p className="text-[11px] uppercase tracking-wider text-accent font-semibold">Ciclo Académico</p>
                <p className="text-sm font-bold">2026 • Operativo</p>
              </div>
            </div>
          </div>
          <div className="absolute -right-8 -bottom-10 w-64 h-64 bg-accent/15 rounded-full blur-3xl pointer-events-none" />
        </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Link href="/admin/teachers" className="block hover:-translate-y-1 transition-transform duration-200">
            <SimpleMetricCard
            title="Docentes Registrados"
            value={isLoadingTeachers ? <Loader2 className="h-6 w-6 animate-spin" /> : teachers.length}
            icon={Users}
            iconBgClass="bg-primary/10 text-primary border border-primary/20"
            iconColorClass="text-primary"
            />
        </Link>
        <Link href="/admin/students" className="block hover:-translate-y-1 transition-transform duration-200">
            <SimpleMetricCard
            title="Estudiantes Activos"
            value={isLoadingStudents ? <Loader2 className="h-6 w-6 animate-spin" /> : students.length}
            icon={Users}
            iconBgClass="bg-accent/20 text-accent border border-accent/30"
            iconColorClass="text-accent"
            />
        </Link>
        <Link href="/admin/courses" className="block hover:-translate-y-1 transition-transform duration-200">
            <SimpleMetricCard
            title="Cursos y Asignaturas"
            value={isLoadingCourses ? <Loader2 className="h-6 w-6 animate-spin" /> : courses.length}
            icon={FileTextIcon}
            iconBgClass="bg-primary/10 text-primary border border-primary/20"
            iconColorClass="text-primary"
            />
        </Link>
        <Link href="/admin/news" className="block hover:-translate-y-1 transition-transform duration-200">
            <SimpleMetricCard
            title="Avisos y Comunicados"
            value={isLoadingNotices ? <Loader2 className="h-6 w-6 animate-spin" /> : notices.length}
            icon={Bookmark}
            iconBgClass="bg-accent/20 text-accent border border-accent/30"
            iconColorClass="text-accent"
            />
        </Link>
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3 shadow-lg animate-fade-in">
          <CardHeader className="flex flex-row items-center justify-between">
            <div className="flex items-center gap-2">
              <Newspaper className="h-5 w-5 text-muted-foreground" />
              <CardTitle className="text-lg">Últimos Avisos</CardTitle>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="ghost" size="icon">
                <Filter className="h-4 w-4" />
              </Button>
              <Button variant="ghost" size="icon" asChild>
                <Link href="/admin/news?tab=crear-aviso">
                  <Plus className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          </CardHeader>
          <CardContent>
             {isLoadingNotices ? (
                <div className="space-y-3">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : notices.length > 0 ? (
              <ul className="space-y-3">
                {notices.slice(0, 5).map((notice) => (
                  <li key={notice.id} className="flex items-center justify-between p-3 rounded-md hover:bg-muted/50 transition-colors">
                    <div className="flex items-center gap-3">
                      <span className={`h-3 w-3 rounded-full ${noticeStatusColors[notice.status] || 'bg-gray-400'}`}></span>
                      <span className="text-sm font-medium text-foreground">{notice.title}</span>
                    </div>
                    <div className="flex items-center gap-4 text-sm text-muted-foreground">
                      <span>{format(new Date(notice.date), "dd 'de' MMM 'de' yyyy", { locale: es })}</span>
                      <Badge variant="outline" className="text-xs">{notice.sender}</Badge>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-10">No hay avisos recientes.</p>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-2 shadow-lg animate-fade-in">
            <CardHeader className="flex flex-row items-center justify-between">
                <div className="flex items-center gap-2">
                    <StickyNote className="h-5 w-5 text-muted-foreground" />
                    <CardTitle className="text-lg">Mi lista de pendientes</CardTitle>
                </div>
                <Dialog open={isReminderDialogOpen} onOpenChange={setIsReminderDialogOpen}>
                    <DialogTrigger asChild>
                        <Button variant="ghost" size="icon">
                            <Plus className="h-4 w-4" />
                        </Button>
                    </DialogTrigger>
                    <DialogContent>
                        <DialogHeader>
                            <DialogTitle>Agregar Recordatorio</DialogTitle>
                            <DialogDescription>Escribe un nuevo recordatorio para no olvidar tus tareas.</DialogDescription>
                        </DialogHeader>
                        <form id="add-reminder-form-admin" onSubmit={handleAddReminder} className="space-y-4 py-4">
                            <div className="grid gap-2">
                                <Label htmlFor="reminder-text-admin">Texto del Recordatorio</Label>
                                <Textarea 
                                    id="reminder-text-admin" 
                                    value={newReminderText}
                                    onChange={(e) => setNewReminderText(e.target.value)}
                                    placeholder="Ej: Revisar presupuesto trimestral..."
                                    required 
                                />
                            </div>
                            <div className="grid gap-2">
                                <Label>Color de la Etiqueta</Label>
                                <div className="flex gap-2">
                                    {reminderColors.map(color => (
                                        <button 
                                            key={color} 
                                            type="button" 
                                            className={`w-8 h-8 rounded-full border-2 transition-all ${newReminderColor === color ? 'border-primary ring-2 ring-ring ring-offset-2 ring-offset-background' : 'border-transparent'}`}
                                            style={{ backgroundColor: color }}
                                            onClick={() => setNewReminderColor(color)}
                                            aria-label={`Seleccionar color ${color}`}
                                        />
                                    ))}
                                </div>
                            </div>
                        </form>
                        <DialogFooter>
                            <Button type="submit" form="add-reminder-form-admin">
                                <Plus className="mr-2 h-4 w-4" /> Agregar
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </CardHeader>
            <CardContent>
                {reminders.length > 0 ? (
                <ul className="space-y-3">
                    {reminders.map((reminder) => (
                    <li key={reminder.id} className="flex items-center gap-3 p-3 rounded-md hover:bg-muted/50 transition-colors border-l-4" style={{ borderColor: reminder.color || 'hsl(var(--primary))' }}>
                        <Info className={`h-5 w-5 flex-shrink-0`} style={{ color: reminder.color || 'hsl(var(--primary))' }} />
                        <p className="text-sm text-foreground flex-grow">{reminder.text}</p>
                        <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive" onClick={() => handleDeleteReminder(reminder.id)}>
                        <Trash2 className="h-4 w-4" />
                        </Button>
                    </li>
                    ))}
                </ul>
                ) : (
                <p className="text-sm text-muted-foreground text-center py-10">No hay recordatorios.</p>
                )}
            </CardContent>
        </Card>
      </section>

      <section className="grid grid-cols-1 gap-6 lg:grid-cols-5 mt-6">
        <DailyAttendanceCalendar className="lg:col-span-3" />
        
        <Card className="lg:col-span-2 shadow-lg animate-fade-in">
          <CardHeader className="flex flex-row items-center justify-between">
             <div className="flex items-center gap-2">
                <LayoutGrid className="h-5 w-5 text-muted-foreground" />
                <CardTitle className="text-lg">Actividad Reciente</CardTitle>
            </div>
            <Button variant="ghost" size="sm">Ver Todo</Button>
          </CardHeader>
          <CardContent>
            {mockRecentActivities.length > 0 ? (
              <ul className="space-y-4">
                {mockRecentActivities.slice(0, 5).map((activity) => {
                  const IconComponent = activityIconMap[activity.icon];
                  const iconColors = activityIconColor[activity.icon];
                  return (
                    <li key={activity.id} className="flex items-center gap-3 p-3 rounded-md hover:bg-muted/50 transition-colors">
                      <div className={cn("p-2 rounded-full", iconColors)}>
                        <IconComponent className="h-5 w-5" />
                      </div>
                      <div className="flex-grow">
                        <p className="text-sm text-foreground">{activity.description}</p>
                        <p className="text-xs text-muted-foreground">{activity.timestamp}</p>
                      </div>
                      <Button variant="ghost" size="icon" className="text-muted-foreground">
                        <MoreHorizontal className="h-4 w-4" />
                      </Button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-10">No hay actividad reciente.</p>
            )}
          </CardContent>
        </Card>
      </section>
      </div>
  );
}
