'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Archive, Megaphone, Pencil, Plus } from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import { noticeAudiences, type InstitutionalNotice } from '@/lib/institutional-notice-admin';

const endpoint = '/api/comunicados';
const status = { publicado: 'Publicado', no_publicado: 'No publicado', vencido: 'Vencido', programado: 'Programado' };
const selectClass = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';
const dateLabel = (date: string | null) => date ? date.slice(0, 10).split('-').reverse().join('/') : '—';

async function request<T>(id?: number, method = 'GET', body?: object, signal?: AbortSignal): Promise<T> {
  const response = await fetch(id ? `${endpoint}/${id}` : endpoint, {
    method, signal, cache: 'no-store',
    ...(body ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'No se pudo completar la operación.');
  return result;
}

export function NewsPageClient() {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ revision: number; data?: InstitutionalNotice[]; error?: string }>();
  const [draft, setDraft] = useState<InstitutionalNotice | 'new'>();
  const [archive, setArchive] = useState<InstitutionalNotice>();
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState('');
  const [message, setMessage] = useState('');
  const current = result?.revision === revision ? result : undefined;
  const editing = draft === 'new' ? undefined : draft;

  useEffect(() => {
    const controller = new AbortController();
    request<InstitutionalNotice[]>(undefined, 'GET', undefined, controller.signal)
      .then((data) => { if (!controller.signal.aborted) setResult({ revision, data }); })
      .catch((err: Error) => { if (!controller.signal.aborted) setResult({ revision, error: err.message }); });
    return () => controller.abort();
  }, [revision]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    setActionError('');
    setMessage('');
    setBusy(true);
    try {
      await request(editing?.id, editing ? 'PUT' : 'POST', {
        titulo: fields.get('titulo'), contenido: fields.get('contenido'), publico_objetivo: fields.get('publico_objetivo'),
        fecha_exp: fields.get('fecha_exp') || null, activo: fields.has('activo'),
      });
      setDraft(undefined);
      setMessage(fields.has('activo') ? 'Aviso guardado para el público seleccionado.' : 'Aviso guardado sin publicar.');
      setRevision((value) => value + 1);
    } catch (err) { setActionError(err instanceof Error ? err.message : 'No se pudo guardar el aviso.'); }
    finally { setBusy(false); }
  }

  async function retire(id: number) {
    setBusy(true);
    setActionError('');
    setMessage('');
    try {
      await request(id, 'DELETE');
      setMessage('Aviso retirado.');
      setRevision((value) => value + 1);
    } catch (err) { setActionError(err instanceof Error ? err.message : 'No se pudo retirar el aviso.'); }
    finally { setBusy(false); }
  }

  return <div className="mx-auto max-w-6xl space-y-5">
    <PageTitle title="Avisos institucionales" icon={Megaphone}>
      <Button disabled={busy} onClick={() => { setDraft('new'); setActionError(''); }}>
        <Plus className="mr-2 h-4 w-4" aria-hidden="true" /> Nuevo aviso
      </Button>
    </PageTitle>
    {message && <p role="status" className="text-sm">{message}</p>}
    {!draft && actionError && <p role="alert" className="text-sm text-destructive">{actionError}</p>}
    {!current && <p role="status" className="text-sm text-muted-foreground">Cargando avisos…</p>}
    {current?.error && <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">{current.error}
      <Button size="sm" variant="outline" onClick={() => setRevision((value) => value + 1)}>Reintentar</Button>
    </div>}
    {current?.data && (current.data.length ? <div className="border-y">
      <Table className="min-w-[38rem]">
        <TableHeader><TableRow>
          <TableHead>Aviso</TableHead><TableHead>Público</TableHead><TableHead>Estado</TableHead>
          <TableHead>Vence</TableHead><TableHead className="text-right">Acciones</TableHead>
        </TableRow></TableHeader>
        <TableBody>{current.data.map((notice) => <TableRow key={notice.id}>
          <TableCell><p className="break-words font-medium">{notice.titulo}</p>
            <p className="text-xs text-muted-foreground">{notice.autor}{notice.activo && notice.fecha_pub ? ` · ${dateLabel(notice.fecha_pub)}` : ''}</p></TableCell>
          <TableCell>{noticeAudiences[notice.publico_objetivo]}</TableCell>
          <TableCell><Badge variant={notice.estado === 'publicado' ? 'default' : 'outline'}>{status[notice.estado]}</Badge></TableCell>
          <TableCell className="whitespace-nowrap">{dateLabel(notice.fecha_exp)}</TableCell>
          <TableCell><div className="flex justify-end gap-2">
            <Button size="icon" variant="outline" disabled={busy} aria-label={`Editar: ${notice.titulo}`} title="Editar"
              onClick={() => { setDraft(notice); setActionError(''); }}><Pencil className="h-4 w-4" /></Button>
            {!!notice.activo && <Button size="icon" variant="outline" disabled={busy} aria-label={`Retirar: ${notice.titulo}`} title="Retirar"
              onClick={() => setArchive(notice)}><Archive className="h-4 w-4" /></Button>}
          </div></TableCell>
        </TableRow>)}</TableBody>
      </Table>
    </div> : <p className="border-y py-4 text-sm text-muted-foreground">Todavía no hay avisos institucionales.</p>)}
    {draft && <Dialog open onOpenChange={(open) => { if (!open && !busy) { setDraft(undefined); setActionError(''); } }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogHeader><DialogTitle>{editing ? 'Editar aviso institucional' : 'Nuevo aviso institucional'}</DialogTitle>
          <DialogDescription>Comunicado del colegio</DialogDescription></DialogHeader>
        <form className="space-y-4" onSubmit={save}>
          <fieldset className="space-y-4" disabled={busy}>
            <div className="space-y-1"><Label htmlFor="institutional-title">Título</Label>
              <Input id="institutional-title" name="titulo" defaultValue={editing?.titulo} maxLength={200} required /></div>
            <div className="space-y-1"><Label htmlFor="institutional-body">Mensaje</Label>
              <Textarea id="institutional-body" name="contenido" defaultValue={editing?.contenido} maxLength={5000} rows={6} required /></div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="min-w-0 space-y-1"><Label htmlFor="institutional-audience">Público</Label>
                <select className={selectClass} id="institutional-audience" name="publico_objetivo" defaultValue={editing?.publico_objetivo ?? 'todos'}>
                  {Object.entries(noticeAudiences).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select></div>
              <div className="min-w-0 space-y-1"><Label htmlFor="institutional-expiry">Vence (opcional)</Label>
                <Input id="institutional-expiry" type="date" name="fecha_exp" defaultValue={editing?.fecha_exp ?? ''} /></div>
            </div>
            <Label className="flex items-center gap-2">
              <input type="checkbox" name="activo" defaultChecked={!editing || !!editing.activo} /> Publicado
            </Label>
          </fieldset>
          {actionError && <p role="alert" className="text-sm text-destructive">{actionError}</p>}
          <Button type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar aviso'}</Button>
        </form>
      </DialogContent>
    </Dialog>}
    <ConfirmDialog open={!!archive} onOpenChange={(open) => { if (!open) setArchive(undefined); }}
      title="Retirar aviso institucional" description="El aviso dejará de mostrarse a sus destinatarios, pero quedará guardado en Administración."
      confirmText="Retirar" onConfirm={() => { if (archive && !busy) void retire(archive.id); }} />
  </div>;
}
