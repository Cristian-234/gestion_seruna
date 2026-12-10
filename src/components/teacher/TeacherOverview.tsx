'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { BookOpen, ClipboardList, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/useAuth';
import { areaLevels } from '@/lib/academico';
import type { TeacherCourse, TeacherOverview as Overview } from '@/lib/teacher-overview';

export function useTeacherOverview() {
  const { usuario } = useAuth();
  const profileId = usuario?.rol === 'docente' ? usuario.profileId : null;
  const [revision, setRevision] = useState(0);
  const key = profileId === null ? null : `${profileId}:${revision}`;
  const [result, setResult] = useState<{ key: string; data?: Overview; error?: string }>();
  useEffect(() => {
    if (profileId === null || key === null) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(`/api/teacher-dashboard/${profileId}`, {
          cache: 'no-store', signal: controller.signal,
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudieron cargar las asignaciones.');
        if (!controller.signal.aborted) setResult({ key, data });
      } catch (error) {
        if (!controller.signal.aborted) setResult({
          key, error: error instanceof Error ? error.message : 'No se pudieron cargar las asignaciones.',
        });
      }
    })();
    return () => controller.abort();
  }, [key, profileId]);

  const current = result?.key === key ? result : undefined;
  return { data: current?.data, error: current?.error, profileId, retry: () => setRevision((n) => n + 1) };
}

export function TeacherLoadError({ error, retry }: { error: string; retry: () => void }) {
  return <div role="alert" className="flex flex-wrap items-center gap-3 border-b pb-3 text-sm text-destructive">
    <p>{error}</p>
    <Button variant="outline" size="sm" onClick={retry}><RefreshCw className="mr-2 h-4 w-4" /> Reintentar</Button>
  </div>;
}

export function TeacherCourseList({ courses, descriptions = false }: { courses: TeacherCourse[]; descriptions?: boolean }) {
  return <ul className="divide-y border-y">
    {courses.map((course) => <li key={course.id} className="flex flex-wrap items-start justify-between gap-3 py-4">
      <div className="flex min-w-0 flex-1 basis-48 items-start gap-3">
        <div className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
          <BookOpen className="h-4 w-4" aria-hidden="true" />
        </div>
        <div className="min-w-0 break-words">
          <p className="text-sm font-semibold">{course.nombre}</p>
          <p className="text-xs text-muted-foreground">{course.area} · {course.codigo_siagie}</p>
          {descriptions && course.descripcion && <p className="mt-2 text-sm text-muted-foreground">{course.descripcion}</p>}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pl-12 sm:pl-0">
        <Badge variant="outline">{course.grado}.° {course.seccion} · {areaLevels[course.nivel]}</Badge>
        <span className="text-xs tabular-nums text-muted-foreground">
          {course.estudiantes} {course.estudiantes === 1 ? 'estudiante' : 'estudiantes'}
        </span>
        {descriptions && <Button asChild size="sm" variant="outline">
          <Link href={`/teacher/courses/${course.id}/tasks`} aria-label={`Tareas de ${course.nombre}`}><ClipboardList className="mr-2 h-4 w-4" /> Tareas</Link>
        </Button>}
      </div>
    </li>)}
  </ul>;
}

export function TeacherEmptyCourses({ anio }: { anio: number | null }) {
  return <p className="border-y py-4 text-sm text-muted-foreground">
    {anio ? 'No tienes cursos asignados para el año escolar activo.' : 'No hay un año escolar activo.'}
  </p>;
}
