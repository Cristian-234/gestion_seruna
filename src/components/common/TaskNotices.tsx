'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Bell, Check, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { taskPublishedTitle, taskReviewedTitle, taskSubmittedTitle, type StudentTaskInbox, type StudentTaskNotice } from '@/lib/student-task-notices';

async function parse(response: Response): Promise<StudentTaskInbox> {
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'No se pudieron consultar las notificaciones.');
  return data;
}

export function TaskNotices({ role }: { role: 'estudiante' | 'docente' }) {
  const endpoint = `/api/${role}/notificaciones`;
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [data, setData] = useState<StudentTaskInbox>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    let request: AbortController | undefined;
    function refresh() {
      if (document.visibilityState === 'hidden') return;
      request?.abort();
      const controller = new AbortController();
      request = controller;
      void fetch(endpoint, { cache: 'no-store', signal: controller.signal }).then(parse).then((result) => {
        if (!controller.signal.aborted) { setData(result); setError(''); }
      }).catch((err: Error) => { if (!controller.signal.aborted) setError(err.message); });
    }
    refresh();
    window.addEventListener('focus', refresh);
    const interval = window.setInterval(refresh, 45000);
    return () => {
      request?.abort();
      window.removeEventListener('focus', refresh);
      window.clearInterval(interval);
    };
  }, [endpoint, revision]);

  async function read(notice: StudentTaskNotice, navigate: boolean) {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      if (!notice.leida) {
        const response = await fetch(endpoint, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: notice.id }),
        });
        if (response.status === 404) {
          setRevision((n) => n + 1);
          return;
        }
        setData(await parse(response));
        setRevision((n) => n + 1);
      }
      if (navigate) {
        setOpen(false);
        if (new URL(notice.href, window.location.origin).pathname === window.location.pathname) {
          // Load the current task or submission when staying on the same page.
          window.history.replaceState(null, '', notice.href);
          window.location.reload();
        } else router.push(notice.href);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo marcar el aviso.');
    } finally { setBusy(false); }
  }

  const unread = data?.sinLeer ?? 0;
  return <Popover open={open} onOpenChange={(value) => { setOpen(value); if (value) setRevision((n) => n + 1); }}>
    <PopoverTrigger asChild>
      <Button variant="outline" size="icon" className="relative shrink-0"
        aria-label={unread ? `Notificaciones, ${unread} sin leer` : 'Notificaciones'}>
        <Bell className="h-5 w-5" />
        {!!unread && <span aria-hidden="true" className="absolute -right-1 -top-1 min-w-4 rounded-md bg-primary px-1 text-[10px] font-semibold leading-4 text-primary-foreground">
          {unread > 99 ? '99+' : unread}
        </span>}
      </Button>
    </PopoverTrigger>
    <PopoverContent align="end" className="w-96 max-w-[calc(100vw_-_2rem)] space-y-2 p-3">
      <h2 className="text-sm font-semibold">Notificaciones</h2>
      {error && <div role="alert" className="space-y-2 text-sm text-destructive">
        <p>{error}</p><Button variant="outline" size="sm" onClick={() => setRevision((n) => n + 1)}><RefreshCw className="mr-2 h-4 w-4" /> Reintentar</Button>
      </div>}
      {!data && !error && <p role="status" className="text-sm text-muted-foreground">Cargando avisos…</p>}
      {data && (data.notificaciones.length === 0 ? <p className="py-2 text-sm text-muted-foreground">No hay notificaciones de tareas.</p> :
        <ul className="max-h-[55dvh] divide-y overflow-y-auto">
          {data.notificaciones.map((notice) => {
            const title = role === 'docente' ? taskSubmittedTitle : notice.tipo === 'recordatorio' ? taskPublishedTitle : taskReviewedTitle;
            return <li key={notice.id} className="flex min-w-0 items-start gap-1 py-2">
              <button type="button" className="min-w-0 flex-1 rounded-md p-1.5 text-left hover:bg-muted focus-visible:outline focus-visible:outline-ring"
                disabled={busy} onClick={() => void read(notice, true)}>
                <span className="flex flex-wrap items-center gap-2 text-xs font-medium">{title}
                  {!notice.leida && <span className="rounded-md bg-secondary px-1.5 py-0.5 text-secondary-foreground">Sin leer</span>}
                </span>
                <span className="mt-1 block break-words text-sm font-semibold">{notice.tarea}</span>
                {notice.estudiante && <span className="block break-words text-xs">{notice.estudiante}</span>}
                <span className="block break-words text-xs text-muted-foreground">{notice.curso} · {notice.fecha}</span>
              </button>
              {!notice.leida && <Button variant="ghost" size="icon" className="h-8 w-8 shrink-0" disabled={busy}
                title="Marcar como leída" aria-label={`Marcar como leída: ${title}: ${notice.tarea}`} onClick={() => void read(notice, false)}>
                <Check className="h-4 w-4" />
              </Button>}
            </li>;
          })}
        </ul>)}
    </PopoverContent>
  </Popover>;
}
