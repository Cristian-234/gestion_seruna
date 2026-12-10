'use client';

import { useEffect, useState } from 'react';
import { Award, Printer, RefreshCw } from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import type { StudentGrades, StudentGrade } from '@/lib/student-grades';

const selectClass = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';

export default function StudentGradesPage() {
  const { usuario } = useAuth();
  const profileId = usuario?.rol === 'estudiante' ? usuario.profileId : null;
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ key: string; data?: StudentGrades; error?: string }>();
  const [year, setYear] = useState<number>();
  const [term, setTerm] = useState<number>();
  const [course, setCourse] = useState<number>();
  const key = profileId === null ? null : `${profileId}:${revision}`;
  const current = result?.key === key ? result : undefined;

  useEffect(() => {
    if (profileId === null || key === null) return;
    const controller = new AbortController();
    void (async () => {
      try {
        const res = await fetch(`/api/estudiantes/${profileId}/calificaciones`, { cache: 'no-store', signal: controller.signal });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'No se pudieron cargar tus notas.');
        if (!controller.signal.aborted) setResult({ key, data });
      } catch (error) {
        if (!controller.signal.aborted) setResult({ key, error: error instanceof Error ? error.message : 'No se pudieron cargar tus notas.' });
      }
    })();
    return () => controller.abort();
  }, [key, profileId]);

  const data = current?.data;
  const activeYear = data?.years.find((entry) => entry.anio === year)?.anio ?? data?.years[0]?.anio;
  const yearRows = data?.grades.filter((row) => row.anio === activeYear) ?? [];
  const activeTerm = term ?? yearRows.reduce((latest, row) => Math.max(latest, row.bimestre), 1);
  const options = new Map(yearRows.map((row) => [row.id_area, row.curso]));
  const groups = new Map<number, StudentGrade[]>();
  for (const row of yearRows) {
    if (row.bimestre !== activeTerm || (course !== undefined && row.id_area !== course)) continue;
    const group = groups.get(row.id_area);
    if (group) group.push(row);
    else groups.set(row.id_area, [row]);
  }

  return <div className="mx-auto max-w-6xl space-y-5">
    <div className="print:hidden">
      <PageTitle title="Mis notas" icon={Award}>
        <Button variant="outline" disabled={!groups.size} onClick={() => window.print()}><Printer className="mr-2 h-4 w-4" /> Imprimir consulta</Button>
      </PageTitle>
    </div>
    {!current && <div role="status" aria-label="Cargando notas" className="space-y-3">
      <Skeleton className="h-12 w-full" /><Skeleton className="h-28 w-full" />
    </div>}
    {current?.error && <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">
      <p>{current.error}</p><Button variant="outline" size="sm" onClick={() => setRevision((n) => n + 1)}>
        <RefreshCw className="mr-2 h-4 w-4" /> Reintentar
      </Button>
    </div>}
    {data && (activeYear === undefined ? <p className="border-y py-4 text-sm text-muted-foreground">No hay matrículas disponibles para consultar notas.</p> : <>
      <div className="grid gap-3 print:hidden sm:grid-cols-[minmax(0,9rem)_minmax(0,10rem)_minmax(0,20rem)]">
        <div className="space-y-1"><Label htmlFor="student-grades-year">Año escolar</Label>
          <select id="student-grades-year" className={selectClass} value={activeYear}
            onChange={(e) => { setYear(Number(e.target.value)); setTerm(undefined); setCourse(undefined); }}>
            {data.years.map((entry) => <option key={entry.anio} value={entry.anio}>{entry.anio}{entry.activo ? ' (activo)' : ''}</option>)}
          </select>
        </div>
        <div className="space-y-1"><Label htmlFor="student-grades-term">Bimestre</Label>
          <select id="student-grades-term" className={selectClass} value={activeTerm} onChange={(e) => setTerm(Number(e.target.value))}>
            {[1, 2, 3, 4].map((item) => <option key={item} value={item}>Bimestre {item}</option>)}
          </select>
        </div>
        <div className="min-w-0 space-y-1"><Label htmlFor="student-grades-course">Curso</Label>
          <select id="student-grades-course" className={selectClass} value={course ?? ''}
            onChange={(e) => setCourse(e.target.value ? Number(e.target.value) : undefined)}>
            <option value="">Todos los cursos</option>
            {[...options].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
          </select>
        </div>
      </div>
      <div id="student-grade-results" className="space-y-5">
        <header className="hidden print:block">
          <h1 className="text-2xl font-semibold">Consulta de notas</h1>
          <p>{usuario?.nombre} {usuario?.apellidos} · {activeYear} · Bimestre {activeTerm}</p>
        </header>
        {!groups.size && <p role="status" className="border-y py-4 text-sm text-muted-foreground">
          No hay calificaciones registradas para esta selección.
        </p>}
        {[...groups].map(([id, rows]) => <section key={id} aria-labelledby={`student-grades-area-${id}`} className="space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-1">
            <h2 id={`student-grades-area-${id}`} className="min-w-0 break-words text-lg font-semibold">{rows[0].curso}</h2>
            <p className="text-xs text-muted-foreground">SIAGIE {rows[0].codigo_siagie}</p>
          </div>
          <ul className="divide-y border-y">
            {rows.map((row) => <li key={row.id_capacidad} className="grid grid-cols-[minmax(0,1fr)_3rem] items-start gap-x-3 gap-y-1 py-3 print:break-inside-avoid">
              <div className="min-w-0 break-words text-sm">
                <span className="mr-2 text-xs text-muted-foreground">{row.codigo_capacidad}</span><span className="font-medium">{row.capacidad}</span>
              </div>
              <Badge variant={row.nota === 'AD' ? 'default' : 'outline'} className="justify-self-end" aria-label={`Nota: ${row.nota}`}>{row.nota}</Badge>
              {row.conclusion_desc && <p className="col-span-2 whitespace-pre-wrap break-words text-sm text-muted-foreground">{row.conclusion_desc}</p>}
            </li>)}
          </ul>
        </section>)}
      </div>
    </>)}
    <style jsx global>{`
      @media print {
        body:has(#student-grade-results) * { visibility: hidden; }
        #student-grade-results, #student-grade-results * { visibility: visible; }
        #student-grade-results { position: absolute; inset: 0 0 auto; padding: 1rem; }
      }
    `}</style>
  </div>;
}
