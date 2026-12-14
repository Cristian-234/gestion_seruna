'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, Check, Hourglass, X } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { PageTitle } from '@/components/common/PageTitle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { AdminLeaveRequest } from '@/lib/school-leave';

const endpoint = '/api/admin/leave-requests';
type Decision = { id: number; estado: 'Aprobado' | 'Rechazado' };

export default function TeacherLeaveAdminPage() {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ revision: number; rows?: AdminLeaveRequest[]; error?: string }>();
  const [tab, setTab] = useState('pendientes');
  const [decision, setDecision] = useState<Decision>();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const current = result?.revision === revision ? result : undefined;
  const rows = current?.rows?.filter((row) => (row.estado === 'Pendiente') === (tab === 'pendientes'));

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(endpoint + '?rol=profesor', { cache: 'no-store', signal: controller.signal });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'No se pudieron consultar las licencias.');
        if (!controller.signal.aborted) setResult({ revision, rows: data });
      } catch (error) {
        if (!controller.signal.aborted) setResult({ revision, error: error instanceof Error ? error.message : 'No se pudieron consultar las licencias.' });
      }
    })();
    return () => controller.abort();
  }, [revision]);

  async function review(value: Decision) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const response = await fetch(endpoint, { method: 'PUT', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...value, rol: 'profesor' }) });
      const data = await response.json();
      if (response.status === 409) setRevision((n) => n + 1);
      if (!response.ok) throw new Error(data.error || 'No se pudo registrar la decisión.');
      setMessage(value.estado === 'Aprobado' ? 'Licencia aprobada.' : 'Licencia rechazada.');
      setRevision((n) => n + 1);
    } catch (error) {
      setError(error instanceof Error ? error.message : 'No se pudo registrar la decisión.');
    } finally { setBusy(false); }
  }

  return <div className="mx-auto max-w-5xl space-y-5">
    <PageTitle title="Licencias docentes" icon={Hourglass}>
      <Button variant="outline" asChild><Link href="/admin/docentes"><ArrowLeft className="mr-2 h-4 w-4" /> Docentes</Link></Button>
    </PageTitle>
    <Tabs value={tab} onValueChange={setTab}>
      <TabsList><TabsTrigger value="pendientes">Pendientes</TabsTrigger><TabsTrigger value="revisadas">Revisadas</TabsTrigger></TabsList>
    </Tabs>
    {message && <p role="status" className="text-sm">{message}</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    {!current && <p role="status" className="text-sm text-muted-foreground">Cargando solicitudes…</p>}
    {current?.error && <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">{current.error}
      <Button size="sm" variant="outline" onClick={() => setRevision((n) => n + 1)}>Reintentar</Button></div>}
    {rows && (rows.length ? <ul className="divide-y border-y">{rows.map((row) => <li key={row.id} className="flex flex-wrap items-start justify-between gap-3 py-4">
      <div className="min-w-0 flex-1 basis-56 space-y-1">
        <div className="flex flex-wrap items-center gap-2"><h2 className="font-semibold">{row.nombre_personal}</h2><Badge variant="outline">{row.estado}</Badge></div>
        <p className="text-sm text-muted-foreground">{row.tipo} · {format(parseISO(row.fecha_inicio), 'dd/MM/yyyy')} a {format(parseISO(row.fecha_fin), 'dd/MM/yyyy')}</p>
        <p className="whitespace-pre-wrap break-words text-sm">{row.descripcion}</p>
      </div>
      {row.estado === 'Pendiente' && <div className="flex flex-wrap gap-2">
        <Button size="sm" disabled={busy} onClick={() => setDecision({ id: row.id, estado: 'Aprobado' })}><Check className="mr-1 h-4 w-4" /> Aprobar</Button>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => setDecision({ id: row.id, estado: 'Rechazado' })}><X className="mr-1 h-4 w-4" /> Rechazar</Button>
      </div>}
    </li>)}</ul> : <p className="border-y py-4 text-sm text-muted-foreground">No hay solicitudes {tab}.</p>)}
    <ConfirmDialog open={!!decision} onOpenChange={(open) => { if (!open) setDecision(undefined); }}
      title={decision?.estado === 'Aprobado' ? 'Aprobar licencia' : 'Rechazar licencia'}
      description="La decisión quedará registrada y será visible para el docente."
      onConfirm={() => { if (decision && !busy) void review(decision); }} />
  </div>;
}
