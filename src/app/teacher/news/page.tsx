'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Newspaper, Pencil, Plus, Trash2 } from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import type { CourseNotice, TeacherNoticeBoard } from '@/lib/school-notices';

const endpoint = '/api/maestros/anuncio';
const date = (value: string) => new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium' }).format(new Date(value));

async function request(method: string, body: object) {
  const response = await fetch(endpoint, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'No se pudo guardar el anuncio.');
}

export default function TeacherNewsPage() {
  const [tab, setTab] = useState('recibidos');
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ revision: number; data?: TeacherNoticeBoard; error?: string }>();
  const [editor, setEditor] = useState<CourseNotice | 'new'>();
  const [removing, setRemoving] = useState<CourseNotice>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const current = result?.revision === revision ? result : undefined;
  const data = current?.data;
  const editing = editor === 'new' ? undefined : editor;

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(endpoint, { cache: 'no-store', signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudieron cargar los avisos.');
        if (!controller.signal.aborted) setResult({ revision, data });
      } catch (error) {
        if (!controller.signal.aborted) setResult({ revision, error: error instanceof Error ? error.message : 'No se pudieron cargar los avisos.' });
      }
    })();
    return () => controller.abort();
  }, [revision]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await request(editing ? 'PUT' : 'POST', {
        title: fields.get('title'), body: fields.get('body'),
        ...(editing ? { id: editing.id } : { courseId: Number(fields.get('course')) }),
      });
      setEditor(undefined);
      setMessage(editing ? 'Anuncio actualizado.' : 'Anuncio publicado.');
      setRevision((value) => value + 1);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No se pudo guardar el anuncio.');
    } finally { setBusy(false); }
  }

  async function deleteNotice(id: number) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await request('DELETE', { id });
      setMessage('Anuncio eliminado.');
      setRevision((value) => value + 1);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No se pudo eliminar el anuncio.');
    } finally { setBusy(false); }
  }

  return <div className="mx-auto max-w-5xl space-y-5">
    <PageTitle title="Avisos" icon={Newspaper}>
      <Button disabled={busy || !data?.courses.length} onClick={() => { setTab('publicados'); setError(''); setEditor('new'); }}>
        <Plus className="mr-2 h-4 w-4" aria-hidden="true" /> Nuevo anuncio
      </Button>
    </PageTitle>
    {message && <p role="status" className="text-sm">{message}</p>}
    {!editor && error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {!current && <p role="status" className="text-sm text-muted-foreground">Cargando avisos…</p>}
    {current?.error && <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">{current.error}
      <Button size="sm" variant="outline" onClick={() => setRevision((value) => value + 1)}>Reintentar</Button>
    </div>}
    {data && <Tabs value={tab} onValueChange={setTab}>
      <TabsList><TabsTrigger value="recibidos">Recibidos</TabsTrigger><TabsTrigger value="publicados">Mis anuncios</TabsTrigger></TabsList>
      <TabsContent value="recibidos">
        <ul className="divide-y border-y">{data.received.map((item) => <li key={item.id} className="space-y-1 py-4">
          <div className="flex flex-wrap items-center gap-2"><h2 className="break-words font-semibold">{item.title}</h2>
            {item.status === 'urgente' && <Badge variant="destructive">Urgente</Badge>}</div>
          <p className="text-sm text-muted-foreground">{item.sender} · {date(item.date)}</p>
          <p className="whitespace-pre-wrap break-words text-sm">{item.body}</p>
        </li>)}</ul>
        {!data.received.length && <p className="py-4 text-sm text-muted-foreground">No hay avisos institucionales vigentes.</p>}
      </TabsContent>
      <TabsContent value="publicados">
        <ul className="divide-y border-y">{data.published.map((item) => <li key={item.id} className="flex flex-wrap items-start justify-between gap-3 py-4">
          <div className="min-w-0 flex-1 basis-52 space-y-1">
            <h2 className="break-words font-semibold">{item.titulo}</h2>
            <p className="text-sm text-muted-foreground">{item.curso} · {date(item.fecha)}</p>
            <p className="whitespace-pre-wrap break-words text-sm">{item.contenido}</p>
          </div>
          <div className="flex gap-2">
            <Button size="icon" variant="outline" disabled={busy} aria-label={`Editar ${item.titulo}`} title="Editar"
              onClick={() => { setError(''); setEditor(item); }}><Pencil className="h-4 w-4" /></Button>
            <Button size="icon" variant="outline" disabled={busy} aria-label={`Eliminar ${item.titulo}`} title="Eliminar"
              onClick={() => setRemoving(item)}><Trash2 className="h-4 w-4" /></Button>
          </div>
        </li>)}</ul>
        {!data.published.length && <p className="py-4 text-sm text-muted-foreground">
          {data.courses.length ? 'Todavía no publicaste anuncios para tus cursos.' : 'No tienes cursos asignados en el año escolar activo.'}
        </p>}
      </TabsContent>
    </Tabs>}
    {editor && <Dialog open onOpenChange={(open) => { if (!open && !busy) setEditor(undefined); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>{editing ? 'Editar anuncio' : 'Nuevo anuncio'}</DialogTitle>
          <DialogDescription>{editing?.curso ?? 'Anuncio para estudiantes del curso seleccionado.'}</DialogDescription>
        </DialogHeader>
        <form className="space-y-4" onSubmit={submit}>
          <fieldset className="space-y-4" disabled={busy}>
            {!editing && <div className="space-y-1"><Label htmlFor="notice-course">Curso</Label>
              <select id="notice-course" name="course" className="h-10 w-full rounded-md border border-input bg-background px-2 text-sm" defaultValue="" required>
                <option value="">Seleccione un curso</option>
                {data?.courses.map((c) => <option key={c.id} value={c.id}>{c.nombre} · {c.grado}° {c.seccion} · {c.nivel}</option>)}
              </select></div>}
            <div className="space-y-1"><Label htmlFor="notice-title">Título</Label>
              <Input id="notice-title" name="title" maxLength={200} defaultValue={editing?.titulo} required /></div>
            <div className="space-y-1"><Label htmlFor="notice-body">Mensaje</Label>
              <Textarea id="notice-body" name="body" maxLength={5000} defaultValue={editing?.contenido} required /></div>
          </fieldset>
          {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
          <Button disabled={busy} type="submit">{busy ? 'Guardando…' : editing ? 'Guardar cambios' : 'Publicar'}</Button>
        </form>
      </DialogContent>
    </Dialog>}
    <ConfirmDialog open={!!removing} onOpenChange={(open) => { if (!open) setRemoving(undefined); }}
      title="Eliminar anuncio" description="El anuncio dejará de aparecer en el curso y en los avisos de los estudiantes."
      confirmText="Eliminar" variant="destructive" onConfirm={() => { if (removing && !busy) void deleteNotice(removing.id); }} />
  </div>;
}
