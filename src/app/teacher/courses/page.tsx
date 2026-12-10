'use client';

import { useState } from 'react';
import Link from 'next/link';
import { BookOpen, GraduationCap, Search } from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { TeacherCourseList, TeacherEmptyCourses, TeacherLoadError, useTeacherOverview } from '@/components/teacher/TeacherOverview';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { areaLevels } from '@/lib/academico';

const normalize = (value: string) => value.trim().toLowerCase().normalize('NFD').replace(/\p{Diacritic}/gu, '');

export default function TeacherCoursesPage() {
  const { data, error, retry } = useTeacherOverview();
  const [search, setSearch] = useState('');
  const [level, setLevel] = useState('');
  const term = normalize(search);
  const courses = data?.courses.filter((course) => (!level || course.nivel === level)
    && normalize(`${course.nombre} ${course.area} ${course.codigo_siagie} ${course.grado} ${course.seccion} ${areaLevels[course.nivel]}`).includes(term)) ?? [];

  return <div className="mx-auto max-w-6xl space-y-5">
    <PageTitle title="Mis cursos" subtitle={data?.anio ? `Año escolar ${data.anio}` : undefined} icon={BookOpen}>
      <Button asChild variant="outline"><Link href="/teacher/registro-calificaciones">
        <GraduationCap className="mr-2 h-4 w-4" /> Registro de calificaciones
      </Link></Button>
    </PageTitle>
    {error && <TeacherLoadError error={error} retry={retry} />}
    {!data && !error && <div role="status" aria-label="Cargando cursos" className="space-y-3">
      {[0, 1, 2].map((item) => <Skeleton key={item} className="h-14 w-full" />)}
    </div>}
    {data && (!data.courses.length ? <TeacherEmptyCourses anio={data.anio} /> : <>
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full max-w-sm space-y-1">
          <Label htmlFor="teacher-course-search">Buscar curso</Label>
          <div className="relative"><Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
            <Input id="teacher-course-search" type="search" className="pl-9" placeholder="Curso, área o sección"
              value={search} onChange={(event) => setSearch(event.target.value)} /></div>
        </div>
        <div className="min-w-40 space-y-1">
          <Label htmlFor="teacher-course-level">Nivel</Label>
          <select id="teacher-course-level" value={level} onChange={(event) => setLevel(event.target.value)}
            className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
            <option value="">Todos los niveles</option><option value="primaria">Primaria</option><option value="secundaria">Secundaria</option>
          </select>
        </div>
      </div>
      <p role="status" className="text-sm text-muted-foreground">
        {courses.length} de {data.courses.length} {data.courses.length === 1 ? 'curso' : 'cursos'}
      </p>
      {courses.length ? <TeacherCourseList courses={courses} descriptions /> : <div className="border-y py-4">
        <p className="mb-2 text-sm text-muted-foreground">No hay cursos que coincidan con los filtros.</p>
        <Button variant="outline" size="sm" onClick={() => { setSearch(''); setLevel(''); }}>Limpiar filtros</Button>
      </div>}
    </>)}
  </div>;
}
