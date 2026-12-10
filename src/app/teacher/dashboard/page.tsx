'use client';

import Link from 'next/link';
import { ArrowRight, BookOpen, CalendarCheck, ClipboardList, GraduationCap, LayoutDashboard, School, Users } from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { TeacherCourseList, TeacherEmptyCourses, TeacherLoadError, useTeacherOverview } from '@/components/teacher/TeacherOverview';
import { TeacherReminders } from '@/components/teacher/TeacherReminders';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';

export default function TeacherDashboardPage() {
  const { usuario } = useAuth();
  const { data, error, profileId, retry } = useTeacherOverview();
  const metrics = data ? [
    { label: 'Cursos asignados', value: data.coursesCount, icon: BookOpen, color: 'text-primary bg-primary/10' },
    { label: 'Secciones', value: data.sectionsCount, icon: School, color: 'text-teal-700 bg-teal-100 dark:text-teal-200 dark:bg-teal-950' },
    { label: 'Estudiantes', value: data.studentsCount, icon: Users, color: 'text-indigo-700 bg-indigo-100 dark:text-indigo-200 dark:bg-indigo-950' },
    { label: 'Entradas QR del alumnado hoy', value: data.todayQrEntries, icon: CalendarCheck, color: 'text-emerald-700 bg-emerald-100 dark:text-emerald-200 dark:bg-emerald-950' },
  ] : [];

  return <div className="mx-auto max-w-6xl space-y-6">
    <PageTitle title="Resumen docente" subtitle={usuario?.nombre} icon={LayoutDashboard} />
    <nav aria-label="Accesos docentes" className="flex flex-wrap gap-2">
      <Button asChild variant="outline"><Link href="/teacher/courses"><BookOpen className="mr-2 h-4 w-4" /> Mis cursos</Link></Button>
      <Button asChild variant="outline"><Link href="/teacher/attendance"><CalendarCheck className="mr-2 h-4 w-4" /> Mi asistencia</Link></Button>
      <Button asChild variant="outline"><Link href="/teacher/registro-calificaciones"><GraduationCap className="mr-2 h-4 w-4" /> Calificaciones</Link></Button>
      <Button asChild variant="outline"><Link href="/teacher/convivencia"><ClipboardList className="mr-2 h-4 w-4" /> Convivencia</Link></Button>
    </nav>
    {error && <TeacherLoadError error={error} retry={retry} />}
    {!data && !error && <div role="status" aria-label="Cargando resumen" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {[0, 1, 2, 3].map((item) => <Skeleton key={item} className="h-24 w-full" />)}
    </div>}
    {data && <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {metrics.map(({ label, value, icon: Icon, color }) => <div key={label} className="flex items-center gap-3 rounded-lg border bg-card p-3">
        <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-md ${color}`}><Icon className="h-4 w-4" aria-hidden="true" /></span>
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">{label}</dt>
          <dd className="text-xl font-semibold tabular-nums">{value}</dd>
        </div>
      </div>)}
    </dl>}
    <div className="grid gap-7 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      {data && <section aria-labelledby="teacher-assignments" className="min-w-0 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div><h2 id="teacher-assignments" className="text-lg font-semibold">Asignaciones</h2>
            {data.anio && <p className="text-sm text-muted-foreground">Año escolar {data.anio}</p>}</div>
          {!!data.courses.length && <Button asChild variant="ghost" size="sm">
            <Link href="/teacher/courses">Ver todos los cursos <ArrowRight className="ml-2 h-4 w-4" /></Link>
          </Button>}
        </div>
        {data.courses.length ? <TeacherCourseList courses={data.courses.slice(0, 5)} /> : <TeacherEmptyCourses anio={data.anio} />}
      </section>}
      {profileId !== null && <TeacherReminders key={profileId} profileId={profileId} />}
    </div>
  </div>;
}
