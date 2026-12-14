'use client';

import { useEffect, useState } from 'react';
import { Megaphone } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import type { SchoolNotice } from '@/lib/school-notices';

export function GuardianInstitutionalNotices() {
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ revision: number; rows?: SchoolNotice[]; error?: string }>();
  const current = result?.revision === revision ? result : undefined;

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const res = await fetch('/api/apoderado/comunicados', { cache: 'no-store', signal: controller.signal });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'No se pudieron consultar los comunicados.');
        if (!controller.signal.aborted) setResult({ revision, rows: data });
      } catch (error) {
        if (!controller.signal.aborted) setResult({ revision, error: error instanceof Error ? error.message : 'No se pudieron consultar los comunicados.' });
      }
    })();
    return () => controller.abort();
  }, [revision]);

  return <details className="border-y">
    <summary className="cursor-pointer py-3 pl-3 text-sm font-medium">
      <span className="inline-flex flex-wrap items-center gap-2 align-middle"><Megaphone className="h-4 w-4" aria-hidden="true" />
        Avisos institucionales {current?.rows?.length ? <span className="rounded-full bg-secondary px-2 py-0.5 text-xs text-secondary-foreground">{current.rows.length}</span> : null}</span>
    </summary>
    {!current && <p role="status" className="pb-3 text-sm text-muted-foreground">Cargando avisos…</p>}
    {current?.error && <div role="alert" className="flex flex-wrap items-center gap-3 pb-3 text-sm text-destructive">
      {current.error}<Button size="sm" variant="outline" onClick={() => setRevision((value) => value + 1)}>Reintentar</Button>
    </div>}
    {current?.rows && (current.rows.length ? <ul className="divide-y">
      {current.rows.map((item) => <li key={item.id} className="space-y-1 py-3">
        <div className="flex flex-wrap items-center gap-2"><h2 className="break-words text-sm font-semibold">{item.title}</h2>
          {item.status === 'urgente' && <Badge variant="destructive">Urgente</Badge>}</div>
        <p className="text-xs text-muted-foreground">{item.sender} · {item.date.slice(0, 10).split('-').reverse().join('/')}</p>
        <p className="whitespace-pre-wrap break-words text-sm">{item.body}</p>
      </li>)}
    </ul> : <p className="pb-3 text-sm text-muted-foreground">No hay avisos vigentes.</p>)}
  </details>;
}
