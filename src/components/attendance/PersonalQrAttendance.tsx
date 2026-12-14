'use client';

import { useEffect, useState } from 'react';
import { CalendarCheck, CalendarDays, LogIn, LogOut, RefreshCw } from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import type { MarkType } from '@/lib/asistencia-qr';

interface DailyAttendance {
  fecha: string;
  hoy: string;
  marks: { tipo: MarkType; hora: string }[];
}

const slots = [
  { tipo: 'entrada', label: 'Entrada', icon: LogIn },
  { tipo: 'salida', label: 'Salida', icon: LogOut },
] as const;
const dayFormat = new Intl.DateTimeFormat('es-PE', { dateStyle: 'long', timeZone: 'UTC' });

export function PersonalQrAttendance({ endpoint }: { endpoint: '/api/docente/mi-asistencia' | '/api/estudiante/mi-asistencia' }) {
  const [date, setDate] = useState('');
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ key: string; data?: DailyAttendance; error?: string }>();
  const [today, setToday] = useState('');
  const key = date + ':' + revision;
  const current = result?.key === key ? result : undefined;
  const data = current?.data;

  useEffect(() => {
    const controller = new AbortController();
    const query = date ? '?' + new URLSearchParams({ fecha: date }) : '';
    void (async () => {
      try {
        const res = await fetch(endpoint + query, { cache: 'no-store', signal: controller.signal });
        const body = await res.json();
        if (!res.ok) throw new Error(body.error || 'No se pudo consultar tu asistencia.');
        if (controller.signal.aborted) return;
        setToday(body.hoy);
        setResult({ key, data: body });
      } catch (error) {
        if (!controller.signal.aborted) setResult({ key, error: error instanceof Error ? error.message : 'No se pudo consultar tu asistencia.' });
      }
    })();
    return () => controller.abort();
  }, [date, endpoint, key]);

  return <div className="mx-auto max-w-6xl space-y-5">
    <PageTitle title="Mi asistencia" subtitle="Entradas y salidas registradas" icon={CalendarCheck} />
    <div className="flex flex-wrap items-end gap-2">
      <div className="w-full max-w-52 space-y-1">
        <Label htmlFor="personal-attendance-date">Fecha</Label>
        <Input id="personal-attendance-date" type="date" value={date || today} min="1000-01-01" max={today || undefined}
          onChange={(event) => setDate(event.target.value)} />
      </div>
      <Button type="button" variant="outline" onClick={() => { setDate(''); setRevision((n) => n + 1); }}>
        <CalendarDays className="mr-2 h-4 w-4" /> Hoy
      </Button>
    </div>
    {current?.error && <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">
      <p>{current.error}</p><Button variant="outline" size="sm" onClick={() => setRevision((n) => n + 1)}>
        <RefreshCw className="mr-2 h-4 w-4" /> Reintentar
      </Button>
    </div>}
    {!current && <div role="status" aria-label="Cargando marcaciones" className="grid gap-3 sm:grid-cols-2">
      <Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" />
    </div>}
    {data && <section aria-labelledby="personal-attendance-day" className="space-y-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="personal-attendance-day" className="text-lg font-semibold">{dayFormat.format(new Date(data.fecha + 'T00:00:00Z'))}</h2>
        <p className="text-xs text-muted-foreground">Hora de Lima</p>
      </div>
      <dl className="grid gap-3 sm:grid-cols-2">
        {slots.map(({ tipo, label, icon: Icon }) => {
          const mark = data.marks.find((item) => item.tipo === tipo);
          return <div key={tipo} className="flex min-h-24 items-center gap-3 rounded-lg border bg-card p-4">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-primary/10 text-primary">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <dt className="text-sm font-medium">{label}</dt>
              <dd className={mark ? 'text-xl font-semibold tabular-nums' : 'text-sm text-muted-foreground'}>
                {mark ? <time dateTime={mark.hora}>{mark.hora}</time> : 'Sin marcación'}
              </dd>
            </div>
          </div>;
        })}
      </dl>
    </section>}
  </div>;
}
