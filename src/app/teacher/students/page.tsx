'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, FileSpreadsheet, FileText, Search, Users } from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { TeacherEmptyCourses, TeacherLoadError } from '@/components/teacher/TeacherOverview';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useAuth } from '@/hooks/useAuth';
import type { TeacherRoster } from '@/lib/teacher-roster';
import type { RosterFormat } from '@/lib/teacher-roster-files';
import { filterRoster, rosterPage, sectionLabel, type RosterOrder } from '@/lib/teacher-roster-view';

const selectClass = 'h-10 w-full min-w-0 rounded-md border border-input bg-background px-3 text-sm';

export default function TeacherStudentsPage() {
  const { usuario } = useAuth();
  const profileId = usuario?.rol === 'docente' ? usuario.profileId : null;
  const [revision, setRevision] = useState(0);
  const requestKey = profileId === null ? null : `${profileId}:${revision}`;
  const [result, setResult] = useState<{ key: string; data?: TeacherRoster; error?: string }>();
  const [section, setSection] = useState('');
  const [course, setCourse] = useState('');
  const [search, setSearch] = useState('');
  const [order, setOrder] = useState<RosterOrder>('asc');
  const [requestedPage, setRequestedPage] = useState(1);
  const [exporting, setExporting] = useState<RosterFormat | null>(null);
  const [exportError, setExportError] = useState('');

  useEffect(() => {
    if (profileId === null || requestKey === null) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(`/api/maestros/${profileId}/estudiantes`, { cache: 'no-store', signal: controller.signal });
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.error || 'No se pudieron cargar tus estudiantes.');
        if (!controller.signal.aborted) setResult({ key: requestKey, data: payload });
      } catch (error) {
        if (!controller.signal.aborted) setResult({
          key: requestKey,
          error: error instanceof Error && error.name !== 'SyntaxError' && error.name !== 'TypeError'
            ? error.message : 'No se pudieron cargar tus estudiantes.',
        });
      }
    })();
    return () => controller.abort();
  }, [profileId, requestKey]);

  const current = result?.key === requestKey ? result : undefined;
  const data = current?.data;
  const sections = [...new Map(data?.courses.map((item) => [item.id_grado_seccion, item])).values()];
  const courses = data?.courses.filter((item) => !section || String(item.id_grado_seccion) === section) ?? [];
  const selectedCourse = courses.find((item) => String(item.id) === course);
  const students = filterRoster(data?.students ?? [], selectedCourse?.id_grado_seccion ?? (section ? Number(section) : undefined), search, order);
  const { page, pageCount, start, rows } = rosterPage(students, requestedPage);

  async function exportList(format: RosterFormat) {
    if (!data?.anio || !students.length || exporting) return;
    setExportError('');
    setExporting(format);
    try {
      const { downloadRoster } = await import('@/lib/teacher-roster-files');
      await downloadRoster(format, data.anio, students);
    } catch {
      setExportError('No se pudo descargar la lista. Vuelve a intentarlo.');
    } finally {
      setExporting(null);
    }
  }

  return <div className="mx-auto max-w-6xl space-y-5">
    <PageTitle title="Mis estudiantes" subtitle={data?.anio ? `Año escolar ${data.anio}` : undefined} icon={Users} />
    {current?.error && <TeacherLoadError error={current.error} retry={() => setRevision((n) => n + 1)} />}
    {!current && <div role="status" aria-label="Cargando estudiantes" className="space-y-3">
      {[0, 1, 2].map((item) => <Skeleton key={item} className="h-12 w-full" />)}
    </div>}
    {data && (data.courses.length === 0 ? <TeacherEmptyCourses anio={data.anio} /> : <>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="min-w-0 space-y-1">
          <Label htmlFor="roster-section">Grado y sección</Label>
          <select id="roster-section" value={section} className={selectClass} onChange={(event) => {
            setSection(event.target.value);
            setCourse('');
            setRequestedPage(1);
          }}>
            <option value="">Todas mis secciones</option>
            {sections.map((item) => <option key={item.id_grado_seccion} value={item.id_grado_seccion}>{sectionLabel(item)}</option>)}
          </select>
        </div>
        <div className="min-w-0 space-y-1">
          <Label htmlFor="roster-course">Curso</Label>
          <select id="roster-course" value={course} className={selectClass} onChange={(event) => {
            setCourse(event.target.value);
            setRequestedPage(1);
          }}>
            <option value="">Todos mis cursos</option>
            {courses.map((item) => <option key={item.id} value={item.id}>{item.nombre}{section ? '' : ` · ${sectionLabel(item)}`}</option>)}
          </select>
        </div>
        <div className="min-w-0 space-y-1">
          <Label htmlFor="roster-search">Buscar por nombre o apellido</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <Input id="roster-search" type="search" className="pl-9" value={search} onChange={(event) => {
              setSearch(event.target.value);
              setRequestedPage(1);
            }} />
          </div>
        </div>
        <div className="min-w-0 space-y-1">
          <Label htmlFor="roster-order">Orden por apellido</Label>
          <select id="roster-order" value={order} className={selectClass} onChange={(event) => {
            setOrder(event.target.value === 'desc' ? 'desc' : 'asc');
            setRequestedPage(1);
          }}>
            <option value="asc">Ascendente (A–Z)</option>
            <option value="desc">Descendente (Z–A)</option>
          </select>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p role="status" className="text-sm text-muted-foreground">
          {students.length} de {data.students.length} {data.students.length === 1 ? 'estudiante' : 'estudiantes'}
        </p>
        <div role="group" aria-label="Exportar lista filtrada" aria-busy={exporting !== null} className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" size="sm" disabled={!students.length || exporting !== null} onClick={() => void exportList('pdf')}>
            <FileText className="mr-2 h-4 w-4" aria-hidden="true" /> Descargar PDF
          </Button>
          <Button type="button" variant="outline" size="sm" disabled={!students.length || exporting !== null} onClick={() => void exportList('xlsx')}>
            <FileSpreadsheet className="mr-2 h-4 w-4" aria-hidden="true" /> Descargar Excel
          </Button>
        </div>
      </div>
      {exportError && <p role="alert" className="text-sm text-destructive">{exportError}</p>}
      {students.length ? <div className="border-y">
        <Table>
          <TableHeader><TableRow>
            <TableHead className="w-16">N.º</TableHead>
            <TableHead>Estudiante</TableHead>
            <TableHead>DNI</TableHead>
            <TableHead>Grado y sección</TableHead>
          </TableRow></TableHeader>
          <TableBody>{rows.map((student, index) => <TableRow key={student.id}>
            <TableCell className="tabular-nums text-muted-foreground">{start + index + 1}</TableCell>
            <TableCell className="break-words font-medium">{student.nombre}</TableCell>
            <TableCell className="tabular-nums">{student.dni}</TableCell>
            <TableCell>{sectionLabel(student)}</TableCell>
          </TableRow>)}</TableBody>
        </Table>
        {pageCount > 1 && <nav aria-label="Paginación de estudiantes" className="flex flex-wrap items-center justify-between gap-2 border-t py-3">
          <span role="status" className="text-sm text-muted-foreground">
            Página {page} de {pageCount} · {start + 1}–{start + rows.length} de {students.length}
          </span>
          <div className="flex gap-2">
            <Button type="button" size="icon" variant="outline" aria-label="Página anterior" title="Página anterior"
              disabled={page === 1} onClick={() => setRequestedPage(page - 1)}><ChevronLeft className="h-4 w-4" aria-hidden="true" /></Button>
            <Button type="button" size="icon" variant="outline" aria-label="Página siguiente" title="Página siguiente"
              disabled={page === pageCount} onClick={() => setRequestedPage(page + 1)}><ChevronRight className="h-4 w-4" aria-hidden="true" /></Button>
          </div>
        </nav>}
      </div> : <div className="space-y-3 border-y py-4 text-sm text-muted-foreground">
        <p>{data.students.length ? 'No hay estudiantes que coincidan con los filtros.' : 'Todavía no hay estudiantes con matrícula activa en tus secciones.'}</p>
        {data.students.length > 0 && <Button variant="outline" size="sm" onClick={() => {
          setSection(''); setCourse(''); setSearch(''); setRequestedPage(1);
        }}>Limpiar filtros</Button>}
      </div>}
    </>)}
  </div>;
}
