'use client';

import { useConfirmation } from '@/components/common/ConfirmationProvider';

import { useEffect, useState } from 'react';
import { ClipboardList, Save } from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { grades, requiresConclusion, type GradebookCapability, type GradebookCourse, type GradebookSheet, type Mark } from '@/lib/gradebook';

const api = '/api/registro-calificaciones';
const selectStyle = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';

async function request<T>(query: string, data?: object, signal?: AbortSignal): Promise<T> {
  const res = await fetch(api + query, { cache: 'no-store', signal, ...(data ? {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  } : {}) });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error ?? 'No se pudo consultar la planilla.');
  return body;
}

type GradebookView = GradebookSheet & { courses: GradebookCourse[]; capacidades: GradebookCapability[] };

function useGradebook(query: string, revision: number, courseId?: number) {
  const key = query + '#' + revision;
  const [state, setState] = useState<{ key: string; courseId?: number; data?: GradebookView; error?: string }>();
  useEffect(() => {
    const abort = new AbortController();
    request<GradebookView>(query, undefined, abort.signal).then((data) => {
      if (!abort.signal.aborted) setState({ key, courseId, data });
    }).catch((error: Error) => { if (!abort.signal.aborted) setState({ key, courseId, error: error.message }); });
    return () => abort.abort();
  }, [query, key, courseId]);
  const current = state?.key === key ? state : undefined;
  return { current, courses: state?.data?.courses ?? [], capacidades: state?.courseId === courseId ? state?.data?.capacidades ?? [] : [] };
}

function normalized(mark: Mark): Mark {
  return { nota: mark.nota, conclusion_desc: mark.conclusion_desc?.trim() || null };
}

function equal(a: Mark, b: Mark) {
  const aa = normalized(a), bb = normalized(b);
  return aa.nota === bb.nota && aa.conclusion_desc === bb.conclusion_desc;
}

export default function GradebookPage() {
  const confirmAction = useConfirmation();
  const [courseId, setCourseId] = useState<number>();
  const [capabilityId, setCapabilityId] = useState<number>();
  const [bimestre, setBimestre] = useState(1);
  const [draft, setDraft] = useState<Record<number, Mark>>({});
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [saveError, setSaveError] = useState('');
  const query = '?' + new URLSearchParams({ vista: 'planilla', bimestre: String(bimestre),
    ...(courseId ? { curso: String(courseId) } : {}), ...(capabilityId ? { capacidad: String(capabilityId) } : {}) });
  const { current, courses, capacidades: capabilities } = useGradebook(query, revision, courseId);
  const curso = courses.find((c) => c.id === courseId) ?? courses[0];
  const capacity = capabilities.find((item) => item.id === capabilityId) ?? capabilities[0];
  const rows = current?.data?.rows ?? [];
  const changes = rows.flatMap((row) => {
    const pending = draft[row.matricula];
    return row.editable && pending && !equal(row, pending)
      ? [{ ...normalized(pending), matricula: row.matricula, anterior: normalized(row) }] : [];
  });
  const missingConclusion = changes.some((change) => requiresConclusion(curso?.nivel ?? '', change.nota) && !change.conclusion_desc);
  const loading = !current;
  const error = current?.error;

  async function changeSelection(action: () => void) {
    if (changes.length && !await confirmAction({ title: 'Descartar cambios',
      description: 'Las calificaciones sin guardar se perderán.', confirmText: 'Descartar', variant: 'destructive' })) return;
    setDraft({});
    setMessage('');
    setSaveError('');
    action();
  }

  useEffect(() => {
    if (!changes.length) return;
    function leave(event: BeforeUnloadEvent) { event.preventDefault(); event.returnValue = ''; }
    window.addEventListener('beforeunload', leave);
    return () => window.removeEventListener('beforeunload', leave);
  }, [changes.length]);

  async function save() {
    if (!curso || !capacity || !changes.length || busy || missingConclusion) return;
    if (changes.some((change) => change.anterior.nota !== null && change.nota === null)
      && !await confirmAction({ title: 'Guardar notas retiradas', description: 'Los registros retirados quedarán sin nota y conservarán su historial.',
        confirmText: 'Guardar cambios' })) return;
    setBusy(true);
    setMessage('');
    setSaveError('');
    try {
      const result = await request<{ guardadas: number }>('', { curso: curso.id, capacidad: capacity.id, bimestre, cambios: changes });
      setDraft({});
      setMessage(result.guardadas === 1 ? 'Se guardó 1 cambio.' : `Se guardaron ${result.guardadas} cambios.`);
      setRevision((r) => r + 1);
    } catch (err) { setSaveError(err instanceof Error ? err.message : 'No se pudo guardar.'); }
    finally { setBusy(false); }
  }

  return <div className="space-y-5">
    <PageTitle title="Registro de calificaciones" icon={ClipboardList}>
      <Button disabled={busy || !changes.length || missingConclusion} onClick={save}><Save className="mr-2 h-4 w-4" />{busy ? 'Guardando…' : 'Guardar cambios'}</Button>
    </PageTitle>
    <div className="grid gap-3 md:grid-cols-[minmax(0,2fr)_10rem_minmax(0,2fr)]">
      <div className="space-y-1"><Label htmlFor="grade-course">Curso</Label>
        <select id="grade-course" className={selectStyle} value={curso?.id ?? ''} disabled={busy || !courses.length}
          onChange={(e) => { const id = Number(e.currentTarget.value); void changeSelection(() => { setCourseId(id); setCapabilityId(undefined); }); }}>
          {!courses.length && <option value="">Sin cursos asignados</option>}
          {courses.map((course) => <option key={course.id} value={course.id}>
            {course.nombre} · {course.grado}° {course.seccion} {course.nivel} · {course.anio}{course.activo ? '' : ' (solo lectura)'}
          </option>)}
        </select>
      </div>
      <div className="space-y-1"><Label htmlFor="grade-term">Bimestre</Label>
        <select id="grade-term" className={selectStyle} value={bimestre} disabled={busy || !curso}
          onChange={(e) => { const term = Number(e.currentTarget.value); void changeSelection(() => setBimestre(term)); }}>
          {[1, 2, 3, 4].map((term) => <option key={term} value={term}>Bimestre {term}</option>)}
        </select>
      </div>
      <div className="space-y-1"><Label htmlFor="grade-capability">Capacidad</Label>
        <select id="grade-capability" className={selectStyle} value={capacity?.id ?? ''} disabled={busy || !capabilities.length}
          onChange={(e) => { const id = Number(e.currentTarget.value); void changeSelection(() => setCapabilityId(id)); }}>
          {!capabilities.length && <option value="">Sin capacidades activas</option>}
          {capabilities.map((item) => <option key={item.id} value={item.id}>{item.codigo} · {item.nombre}</option>)}
        </select>
      </div>
    </div>
    {(error || saveError) && <p role="alert" className="text-sm text-destructive">{error || saveError} <Button variant="outline" size="sm"
      onClick={() => changeSelection(() => {
        if (error) { setCourseId(undefined); setCapabilityId(undefined); }
        setRevision((r) => r + 1);
      })}>Recargar planilla</Button></p>}
    {message && <p role="status" className="text-sm">{message}</p>}
    {loading && <p role="status" className="text-sm text-muted-foreground">Cargando planilla…</p>}
    {!loading && !error && !curso && <p className="text-sm text-muted-foreground">No tienes cursos asignados.</p>}
    {!loading && !error && curso && !capacity && <p className="text-sm text-muted-foreground">El área de este curso no tiene capacidades activas.</p>}
    {current?.data && curso && capacity && !error && <>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3">
        <h2 className="text-sm font-semibold break-words">{capacity?.nombre}</h2>
        {changes.length > 0 && <Badge variant="outline">{changes.length} sin guardar</Badge>}
      </div>
      <Table>
        <TableHeader><TableRow><TableHead>Estudiante</TableHead><TableHead className="w-36">Nota</TableHead><TableHead>Conclusión descriptiva</TableHead></TableRow></TableHeader>
        <TableBody>{rows.map((row) => {
          const current: Mark = draft[row.matricula] ?? row;
          const missing = row.editable && !equal(row, current) && requiresConclusion(curso?.nivel ?? '', current.nota) && !current.conclusion_desc?.trim();
          function edit(update: Partial<Mark>) { setDraft((old) => ({ ...old, [row.matricula]: { ...current, ...update } })); }
          return <TableRow key={row.matricula}>
            <TableCell className="min-w-40 align-top font-medium">{row.nombre}
              {!row.editable && <span className="block text-xs text-muted-foreground">{row.bimestre_ingreso && row.bimestre_ingreso > bimestre
                ? 'Ingreso en bimestre ' + row.bimestre_ingreso : 'Solo lectura'}</span>}
            </TableCell>
            <TableCell className="align-top"><select aria-label={`Nota de ${row.nombre}`} className={selectStyle} disabled={busy || !row.editable}
              value={current.nota ?? ''} onChange={(e) => edit({ nota: (e.target.value || null) as Mark['nota'] })}>
              <option value="">Sin nota</option>{grades.map((value) => <option key={value} value={value}>{value}</option>)}
            </select></TableCell>
            <TableCell><Textarea aria-label={`Conclusión de ${row.nombre}`} aria-invalid={missing} className="min-w-48" rows={2} maxLength={3000}
              disabled={busy} readOnly={!row.editable} value={current.conclusion_desc ?? ''}
              onChange={(e) => edit({ conclusion_desc: e.target.value })} />
              {missing && <p className="mt-1 text-xs text-destructive">Obligatoria para la nota {current.nota}.</p>}
            </TableCell>
          </TableRow>;
        })}
        {!rows.length && <TableRow><TableCell colSpan={3}>No hay matrículas registradas para esta sección y año.</TableCell></TableRow>}</TableBody>
      </Table>
    </>}
  </div>;
}
