'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, Ban, ClipboardList, Download, Pencil, Plus, RotateCcw } from 'lucide-react';
import { useConfirmation } from '@/components/common/ConfirmationProvider';
import { PageTitle } from '@/components/common/PageTitle';
import { TeacherLoadError } from '@/components/teacher/TeacherOverview';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { formatCourseDeadline, formatTaskPoints, submissionLabels, type TeacherSubmission, type TeacherTask } from '@/lib/course-work';

type TasksData = { curso: { nombre: string; grado: number; seccion: string; nivel: string; anio: number }; tareas: TeacherTask[] };

async function request<T>(url: string, body?: object, signal?: AbortSignal, method: 'POST' | 'PATCH' = 'POST'): Promise<T> {
  const res = await fetch(url, { signal, cache: 'no-store', ...(body ? {
    method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  } : {}) });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'No se pudo completar la operación.');
  return data;
}

function useTasks<T>(url: string, revision: number) {
  const key = url + ':' + revision;
  const [result, setResult] = useState<{ key: string; data?: T; error?: string }>();
  useEffect(() => {
    const abort = new AbortController();
    void request<T>(url, undefined, abort.signal).then((data) => {
      if (!abort.signal.aborted) setResult({ key, data });
    }).catch((error: Error) => {
      if (!abort.signal.aborted) setResult({ key, error: error.message });
    });
    return () => abort.abort();
  }, [key, url]);
  return result?.key === key ? result : undefined;
}

type Selection = { task: number; delivery?: number };

export function CourseTasks({ course, initialSelection }: { course: number; initialSelection?: Selection }) {
  const url = `/api/curso-tareas?curso=${course}`;
  const confirm = useConfirmation();
  const [revision, setRevision] = useState(0);
  const [editor, setEditor] = useState<'new' | TeacherTask>();
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [actionError, setActionError] = useState('');
  const [selection, setSelection] = useState(initialSelection);
  const result = useTasks<TasksData>(url, revision);
  const data = result?.data;
  const task = data?.tareas.find((item) => item.id === selection?.task);

  const editing = editor === 'new' ? undefined : editor;
  const fixedTerms = !!editing?.con_entregas;

  function openEditor(next: 'new' | TeacherTask) {
    setError('');
    setNotice('');
    setActionError('');
    setEditor(next);
  }

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try {
      if (editing) await request(url + '&tarea=' + editing.id, { ...body, accion: 'editar' }, undefined, 'PATCH');
      else await request(url, body);
      setEditor(undefined);
      setNotice(editing ? 'Tarea actualizada.' : 'Tarea publicada.');
      setRevision((n) => n + 1);
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo guardar la tarea.'); }
    finally { setBusy(false); }
  }

  async function toggleTask(item: TeacherTask) {
    if (busy) return;
    const deactivate = !!item.activo;
    if (deactivate && !await confirm({
      title: 'Desactivar tarea', description: 'Ya no recibirá envíos. Se conservarán las entregas y sus correcciones.',
      confirmText: 'Desactivar tarea', variant: 'destructive',
    })) return;
    setBusy(true);
    setNotice('');
    setActionError('');
    try {
      await request(url + '&tarea=' + item.id, { accion: deactivate ? 'desactivar' : 'reactivar' }, undefined, 'PATCH');
      setNotice(deactivate ? 'Tarea desactivada. Las entregas se conservaron.' : 'Tarea reactivada.');
      setRevision((n) => n + 1);
    } catch (err) { setActionError(err instanceof Error ? err.message : 'No se pudo cambiar el estado de la tarea.'); }
    finally { setBusy(false); }
  }

  return <div className="mx-auto max-w-6xl space-y-5">
    <PageTitle title="Tareas del curso" subtitle={data?.curso.nombre} icon={ClipboardList}>
      <Button asChild variant="outline"><Link href="/teacher/courses"><ArrowLeft className="mr-2 h-4 w-4" /> Mis cursos</Link></Button>
    </PageTitle>
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {actionError && <p role="alert" className="text-sm text-destructive">{actionError}</p>}
    {result?.error && <TeacherLoadError error={result.error} retry={() => setRevision((n) => n + 1)} />}
    {!result && <p role="status" className="text-sm text-muted-foreground">Cargando tareas…</p>}
    {data && <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm capitalize text-muted-foreground">{data.curso.grado}.° {data.curso.seccion} · {data.curso.nivel} · {data.curso.anio}</p>
        <Button disabled={busy} onClick={() => openEditor('new')}><Plus className="mr-2 h-4 w-4" /> Nueva tarea</Button>
      </div>
      <ul className="divide-y border-y">
        {data.tareas.map((item) => <li key={item.id} className="flex flex-wrap items-start justify-between gap-3 py-4">
          <div className="min-w-0 flex-1 basis-48">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <h2 className="min-w-0 break-words text-sm font-semibold">{item.titulo}</h2>
              {!item.activo && <Badge variant="secondary">Desactivada</Badge>}
            </div>
            <p className="text-xs text-muted-foreground">Entrega: {formatCourseDeadline(item.fecha_entrega)} (Lima)</p>
            <p className="text-xs text-muted-foreground">Puntaje máximo: {formatTaskPoints(item.max_puntos)}</p>
            {item.descripcion && <p className="mt-2 whitespace-pre-wrap break-words text-sm">{item.descripcion}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={busy} onClick={() => setSelection({ task: item.id })}>Ver entregas ({item.entregadas})</Button>
            <Button size="sm" variant="outline" disabled={busy} onClick={() => openEditor(item)}><Pencil className="mr-2 h-4 w-4" /> Editar tarea</Button>
            <Button size="sm" variant="ghost" disabled={busy} onClick={() => void toggleTask(item)}>
              {item.activo ? <><Ban className="mr-2 h-4 w-4" /> Desactivar</> : <><RotateCcw className="mr-2 h-4 w-4" /> Reactivar</>}
            </Button>
          </div>
        </li>)}
        {!data.tareas.length && <li className="py-4 text-sm text-muted-foreground">No hay tareas publicadas.</li>}
      </ul>
    </>}
    <Dialog open={!!editor} onOpenChange={(value) => { if (!value && !busy) setEditor(undefined); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>{editing ? 'Editar tarea' : 'Nueva tarea'}</DialogTitle><DialogDescription>{data?.curso.nombre}</DialogDescription></DialogHeader>
        <form className="space-y-4" onSubmit={save} key={editing?.id ?? 'new'}>
          <fieldset disabled={busy} className="min-w-0 space-y-3">
            <div className="space-y-1"><Label htmlFor="task-title">Título</Label><Input id="task-title" name="titulo" maxLength={200}
              defaultValue={editing?.titulo} required /></div>
            <div className="space-y-1"><Label htmlFor="task-description">Instrucciones</Label><Textarea id="task-description"
              name="descripcion" maxLength={6000} defaultValue={editing?.descripcion ?? undefined} /></div>
            <div className="space-y-1"><Label htmlFor="task-deadline">Fecha y hora de entrega (Lima)</Label>
              <Input id="task-deadline" type="datetime-local" name="fecha_entrega" disabled={fixedTerms}
                defaultValue={editing?.fecha_entrega.slice(0, 16)} required /></div>
            <div className="space-y-1"><Label htmlFor="task-max-points">Puntaje máximo</Label>
              <Input id="task-max-points" type="number" name="max_puntos" min="0.01" max="999.99" step="0.01"
                defaultValue={editing?.max_puntos ?? '100'} disabled={fixedTerms} required /></div>
            {fixedTerms && <p className="text-xs text-muted-foreground">El plazo y el puntaje máximo se mantienen porque ya hay entregas.</p>}
          </fieldset>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <DialogFooter><Button variant="outline" type="button" disabled={busy} onClick={() => setEditor(undefined)}>Cancelar</Button>
            <Button type="submit" disabled={busy}>{busy ? 'Guardando…' : editing ? 'Guardar cambios' : 'Publicar tarea'}</Button></DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
    {task && <Submissions key={`${task.id}:${selection?.delivery ?? ''}`} url={url} task={task}
      delivery={selection?.delivery} close={() => setSelection(undefined)} />}
  </div>;
}

function Submissions({ url, task, delivery, close }: { url: string; task: TeacherTask; delivery?: number; close: () => void }) {
  const [revision, setRevision] = useState(0);
  const [editing, setEditing] = useState<number>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const query = url + '&tarea=' + task.id;
  const result = useTasks<{ entregas: TeacherSubmission[] }>(delivery ? query + '&entrega=' + delivery : query, revision);
  const rows = result?.data?.entregas;

  async function grade(event: FormEvent<HTMLFormElement>, delivery: number) {
    event.preventDefault();
    if (busy) return;
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError('');
    try {
      await request(query + '&entrega=' + delivery, body, undefined, 'PATCH');
      setEditing(undefined);
      setNotice('Calificación guardada.');
      setRevision((n) => n + 1);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar la calificación.');
    } finally { setBusy(false); }
  }

  return <Dialog open onOpenChange={(value) => { if (!value && !busy) close(); }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
      <DialogHeader><DialogTitle>{delivery ? 'Detalle de la entrega' : 'Entregas'}</DialogTitle><DialogDescription className="break-words">{task.titulo} · Máximo {formatTaskPoints(task.max_puntos)} puntos</DialogDescription></DialogHeader>
      {notice && <p role="status" className="text-sm">{notice}</p>}
      {!result && <p role="status" className="text-sm text-muted-foreground">Cargando entregas…</p>}
      {result?.error && <TeacherLoadError error={result.error} retry={() => setRevision((n) => n + 1)} />}
      {rows && <ul className="divide-y border-y">
        {rows.map((row) => <li key={row.id} className="space-y-2 py-3">
          <div className="flex flex-wrap items-start justify-between gap-2"><h3 className="min-w-0 break-words text-sm font-semibold">{row.estudiante}</h3>
            <div className="flex flex-wrap gap-1"><Badge variant="outline">{submissionLabels[row.estado]}</Badge>
              {row.estado === 'calificado' && !!row.fue_tardia && <Badge variant="secondary">Entrega tardía</Badge>}</div></div>
          {row.fecha && <p className="text-xs text-muted-foreground">{formatCourseDeadline(row.fecha)} (Lima)</p>}
          {row.comentario && <p className="whitespace-pre-wrap break-words text-sm">{row.comentario}</p>}
          {row.estado === 'calificado' && editing !== row.id && <div className="space-y-1">
            {row.puntos_obtenidos !== null && <p className="text-sm font-semibold">
              {formatTaskPoints(row.puntos_obtenidos)} / {formatTaskPoints(task.max_puntos)} puntos
            </p>}
            {row.retroaliment && <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{row.retroaliment}</p>}
          </div>}
          <div className="flex flex-wrap gap-2">
            {!!row.tiene_archivo && <Button asChild variant="outline" size="sm">
              <a href={query + '&archivo=1&entrega=' + row.id}><Download className="mr-2 h-4 w-4" /> Descargar adjunto</a>
            </Button>}
            {!!task.activo && editing !== row.id && <Button size="sm" variant="outline" disabled={busy} onClick={() => {
              setError(''); setNotice(''); setEditing(row.id);
            }}><Pencil className="mr-2 h-4 w-4" />{row.estado === 'calificado' ? 'Editar corrección' : 'Calificar entrega'}</Button>}
          </div>
          {editing === row.id && <form onSubmit={(event) => void grade(event, row.id)} className="space-y-3 border-t pt-3">
            <fieldset disabled={busy} className="min-w-0 space-y-3">
              <div className="max-w-40 space-y-1"><Label htmlFor="delivery-points">Puntaje</Label>
                <Input id="delivery-points" name="puntos_obtenidos" type="number" min="0" max={Number(task.max_puntos)}
                  step="0.01" required defaultValue={row.puntos_obtenidos ?? undefined} /></div>
              <div className="space-y-1"><Label htmlFor="delivery-feedback">Retroalimentación</Label>
                <Textarea id="delivery-feedback" name="retroaliment" maxLength={6000}
                  defaultValue={row.retroaliment ?? undefined} /></div>
            </fieldset>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <div className="flex flex-wrap gap-2">
              <Button type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar corrección'}</Button>
              <Button type="button" variant="outline" disabled={busy} onClick={() => setEditing(undefined)}>Cancelar</Button>
            </div>
          </form>}
        </li>)}
        {!rows.length && <li className="py-3 text-sm text-muted-foreground">Aún no hay entregas.</li>}
      </ul>}
    </DialogContent>
  </Dialog>;
}
