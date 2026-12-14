'use client';

import { useEffect, useState } from 'react';
import { CalendarClock, RefreshCw } from 'lucide-react';
import { WeeklyScheduleGrid } from '@/components/calendar/WeeklyScheduleGrid';
import { PageTitle } from '@/components/common/PageTitle';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth } from '@/hooks/useAuth';
import type { WeeklySchedule } from '@/lib/school-schedule';

export function WeeklyScheduleView({ role }: { role: 'docente' | 'estudiante' }) {
  const { usuario } = useAuth();
  const profileId = usuario?.rol === role ? usuario.profileId : null;
  const [revision, setRevision] = useState(0);
  const key = profileId === null ? null : `${role}:${profileId}:${revision}`;
  const [state, setState] = useState<{ key: string; data?: WeeklySchedule; error?: string }>();

  useEffect(() => {
    if (key === null || profileId === null) return;
    const controller = new AbortController();
    const endpoint = role === 'docente' ? `/api/horario/${profileId}` : `/api/estudiantes/${profileId}/horario`;
    void (async () => {
      try {
        const response = await fetch(endpoint, { cache: 'no-store', signal: controller.signal });
        const payload = await response.json();
        if (!response.ok) {
          if (!controller.signal.aborted) setState({ key, error: payload.error ?? 'No se pudo cargar tu horario.' });
          return;
        }
        if (!controller.signal.aborted) setState({ key, data: payload });
      } catch {
        if (!controller.signal.aborted) setState({ key, error: 'No se pudo cargar tu horario.' });
      }
    })();
    return () => controller.abort();
  }, [key, profileId, role]);

  const result = state?.key === key ? state : undefined;
  const data = result?.data;
  return <div className="mx-auto w-full min-w-0 max-w-6xl space-y-5">
    <PageTitle title="Mi horario semanal" subtitle={data?.anio ? `Año escolar ${data.anio}` : undefined} icon={CalendarClock} />
    {!result && <div role="status" aria-label="Cargando horario" className="space-y-3">
      {[1, 2, 3].map((item) => <Skeleton key={item} className="h-12 w-full" />)}
    </div>}
    {result?.error && <div role="alert" className="flex flex-wrap items-center gap-3 border-b pb-3 text-sm text-destructive">
      <p>{result.error}</p>
      <Button variant="outline" size="sm" onClick={() => setRevision((value) => value + 1)}>
        <RefreshCw className="mr-2 h-4 w-4" aria-hidden="true" /> Reintentar
      </Button>
    </div>}
    {data && (data.clases.length ? <WeeklyScheduleGrid classes={data.clases} role={role} /> : <p className="border-y py-4 text-sm text-muted-foreground">
      {data.anio ? 'No tienes clases programadas en el año escolar activo.' : 'No hay un año escolar activo.'}
    </p>)}
  </div>;
}
