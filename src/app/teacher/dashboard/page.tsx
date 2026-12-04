
'use client';

import * as React from 'react';
import Link from 'next/link';
import { PageTitle } from "@/components/common/PageTitle";
import { SimpleMetricCard } from "@/components/dashboard/SimpleMetricCard";
import { Book, Users, CalendarCheck, StickyNote, Info, Trash2, Plus } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
import { useAuth } from '@/hooks/useAuth';
import { Skeleton } from '@/components/ui/skeleton';

interface Reminder {
  id: string;
  text: string;
  color?: string; // For the left accent bar
}

interface DashboardMetrics {
    coursesCount: number;
    studentsCount: number;
    todayQrEntries: number;
}

const MetricCardSkeleton = () => (
    <Card className="shadow-md">
        <CardContent className="p-4 flex items-center gap-4">
            <Skeleton className="h-12 w-12 rounded-lg" />
            <div className="space-y-2">
                <Skeleton className="h-6 w-8" />
                <Skeleton className="h-4 w-24" />
            </div>
        </CardContent>
    </Card>
);

export default function TeacherDashboardPage() {
    const { usuario } = useAuth();
    const [reminders, setReminders] = React.useState<Reminder[]>([]);
    const [isReminderDialogOpen, setIsReminderDialogOpen] = React.useState(false);
    const [newReminderText, setNewReminderText] = React.useState('');
    const [newReminderColor, setNewReminderColor] = React.useState('hsl(var(--primary))');

    const [metrics, setMetrics] = React.useState<DashboardMetrics | null>(null);
    const [isLoadingMetrics, setIsLoadingMetrics] = React.useState(true);
    const [metricsError, setMetricsError] = React.useState('');
    
    // Fetch dashboard metrics
    React.useEffect(() => {
        async function fetchMetrics() {
            if (!usuario?.identificador) {
                setIsLoadingMetrics(false);
                return;
            }
            try {
                const response = await fetch(`/api/teacher-dashboard/${usuario.identificador}`);
                if (!response.ok) throw new Error('No se pudo cargar el resumen docente.');
                setMetrics(await response.json());
                setMetricsError('');
            } catch (error) {
                setMetricsError(error instanceof Error ? error.message : 'No se pudo cargar el resumen docente.');
            } finally {
                setIsLoadingMetrics(false);
            }
        }
        fetchMetrics();
    }, [usuario]);


    // Load reminders from localStorage
    React.useEffect(() => {
        if (usuario?.identificador) {
            const storedReminders = localStorage.getItem(`teacherPendientes_${usuario.identificador}`);
            if (storedReminders) {
                setReminders(JSON.parse(storedReminders));
            }
        }
    }, [usuario?.identificador]);
    
    // Save reminders to localStorage
    const saveReminders = (newReminders: Reminder[]) => {
        if (usuario?.identificador) {
            localStorage.setItem(`teacherPendientes_${usuario.identificador}`, JSON.stringify(newReminders));
            setReminders(newReminders);
        }
    };


    const handleAddReminder = (e: React.FormEvent) => {
        e.preventDefault();
        if (!newReminderText.trim()) return;

        const newReminder: Reminder = {
            id: `R${Date.now()}`,
            text: newReminderText,
            color: newReminderColor,
        };
        const updatedReminders = [newReminder, ...reminders];
        saveReminders(updatedReminders);

        setNewReminderText('');
        setNewReminderColor('hsl(var(--primary))');
        setIsReminderDialogOpen(false);
    };

    const handleDeleteReminder = (id: string) => {
        const updatedReminders = reminders.filter(r => r.id !== id);
        saveReminders(updatedReminders);
    };

    const reminderColors = ['hsl(var(--primary))', 'hsl(var(--accent))', 'hsl(var(--destructive))', 'hsl(var(--chart-3))'];
    
    const renderMetricCards = () => {
        if (isLoadingMetrics) {
            return Array.from({ length: 3 }).map((_, index) => (
                <MetricCardSkeleton key={index} />
            ));
        }

        return (
            <>
                <Link href="/teacher/registro-calificaciones" className="block hover:-translate-y-1 transition-transform duration-200">
                    <SimpleMetricCard
                        title="Mis Cursos"
                        value={metrics?.coursesCount ?? '—'}
                        icon={Book}
                        iconBgClass="bg-blue-100 dark:bg-blue-500/30"
                        iconColorClass="text-blue-500 dark:text-blue-300"
                    />
                </Link>
                <Link href="/teacher/convivencia" className="block hover:-translate-y-1 transition-transform duration-200">
                    <SimpleMetricCard
                        title="Total de Estudiantes"
                        value={metrics?.studentsCount ?? '—'}
                        icon={Users}
                        iconBgClass="bg-yellow-100 dark:bg-yellow-500/30"
                        iconColorClass="text-yellow-500 dark:text-yellow-300"
                    />
                </Link>
                <SimpleMetricCard
                        title="Entradas QR de hoy"
                        value={metrics?.todayQrEntries ?? '—'}
                        icon={CalendarCheck}
                        iconBgClass="bg-green-100 dark:bg-green-500/30"
                        iconColorClass="text-green-500 dark:text-green-300"
                />
            </>
        );
    }
    
    return (
        <div className="space-y-6 md:space-y-8">
            <PageTitle title="Panel del Docente" subtitle={`Bienvenido, ${usuario?.primer_nombre || 'Docente'}`} />

            {metricsError && <p role="alert" className="text-sm text-destructive">{metricsError}</p>}
            <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
               {renderMetricCards()}
            </section>

            <section className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                <Card className="shadow-lg animate-fade-in lg:col-span-2">
                    <CardHeader>
                        <CardTitle>Gestión académica</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="flex flex-wrap gap-3">
                            <Button asChild variant="outline"><Link href="/teacher/registro-calificaciones">Registro de calificaciones</Link></Button>
                            <Button asChild variant="outline"><Link href="/teacher/convivencia">Convivencia</Link></Button>
                        </div>
                    </CardContent>
                </Card>

                <Card className="shadow-lg animate-fade-in">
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
                                    <DialogTitle>Agregar Pendiente</DialogTitle>
                                    <DialogDescription>Escribe una nueva tarea para no olvidar tus pendientes.</DialogDescription>
                                </DialogHeader>
                                <form id="add-reminder-form" onSubmit={handleAddReminder} className="space-y-4 py-4">
                                    <div className="grid gap-2">
                                        <Label htmlFor="reminder-text">Texto del Pendiente</Label>
                                        <Textarea
                                            id="reminder-text"
                                            value={newReminderText}
                                            onChange={(e) => setNewReminderText(e.target.value)}
                                            placeholder="Ej: Calificar exámenes de 10º grado..."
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
                                    <Button type="submit" form="add-reminder-form">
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
                        <p className="text-sm text-muted-foreground text-center py-10">No hay pendientes.</p>
                        )}
                    </CardContent>
                </Card>
            </section>

        </div>
    );
}
