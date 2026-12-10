'use client';

import { useEffect, useState } from 'react';
import { Bell, Check, ChevronDown } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { guardianLabels } from '@/lib/guardian-portal';
import type { GuardianInbox, GuardianNotice } from '@/lib/guardian-notices';

const endpoint = '/api/apoderado/notificaciones';

async function parseInbox(response: Response): Promise<GuardianInbox> {
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? 'No se pudieron cargar los avisos.');
  return body;
}

export function GuardianNotices({ revision, onOpen }: {
  revision: number;
  onOpen: (notice: GuardianNotice) => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState<{ revision: number; refresh: number; data?: GuardianInbox; error?: string }>();
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const current = result?.revision === revision && result.refresh === refresh ? result : undefined;
  useEffect(() => {
    const abort = new AbortController();
    fetch(endpoint, { cache: 'no-store', signal: abort.signal }).then(parseInbox)
      .then((data) => { if (!abort.signal.aborted) setResult({ revision, refresh, data }); })
      .catch((error: Error) => { if (!abort.signal.aborted) setResult({ revision, refresh, error: error.message }); });
    return () => abort.abort();
  }, [revision, refresh]);

  async function read(notice: GuardianNotice, open: boolean) {
    setSaveError('');
    if (notice.leida && open) { onOpen(notice); return; }
    setSaving(true);
    try {
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: notice.id }),
      });
      if (response.status === 404) setRefresh((r) => r + 1);
      const data = await parseInbox(response);
      setResult({ revision, refresh, data });
      if (open) onOpen(notice);
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'No se pudo marcar el aviso.');
    } finally { setSaving(false); }
  }

  return <section aria-label="Notificaciones" className="border-y">
    <div className="flex items-center justify-between gap-2 py-2">
      <Button variant="ghost" className="gap-2" aria-expanded={expanded} aria-controls="guardian-notices"
        onClick={() => {
          if (!expanded && !saving) { setSaveError(''); setRefresh((r) => r + 1); }
          setExpanded(!expanded);
        }}>
        <Bell className="h-4 w-4" /> Notificaciones
        {!!current?.data?.sinLeer && <Badge aria-label={`${current.data.sinLeer} sin leer`}>{current.data.sinLeer}</Badge>}
        <ChevronDown className={`h-4 w-4 ${expanded ? 'rotate-180' : ''}`} />
      </Button>
    </div>
    <div id="guardian-notices" hidden={!expanded} className="pb-3">
      {!current && <p role="status" className="text-sm text-muted-foreground">Cargando notificaciones…</p>}
      {(current?.error || saveError) && <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">
        {current?.error || saveError}
        <Button variant="outline" size="sm" onClick={() => { setSaveError(''); setRefresh((r) => r + 1); }}>Actualizar avisos</Button>
      </div>}
      {current?.data && (!current.data.notificaciones.length ?
        <p className="text-sm text-muted-foreground">No hay notificaciones recientes.</p> :
        <ul className="max-h-80 divide-y overflow-y-auto">
          {current.data.notificaciones.map((notice) => <li key={notice.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2 break-words text-sm font-medium"><span>{notice.titulo}</span>
                {!notice.leida && <Badge variant="secondary">Sin leer</Badge>}</div>
              <p className="break-words text-xs text-muted-foreground">
                {[notice.estudiante, guardianLabels[notice.modulo], notice.fecha].filter(Boolean).join(' · ')}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {notice.matricula !== null && <Button variant="ghost" size="sm" disabled={saving}
                onClick={() => void read(notice, true)}>Ver {guardianLabels[notice.modulo].toLowerCase()}</Button>}
              {!notice.leida && <Button variant="outline" size="icon" className="h-8 w-8" disabled={saving}
                title="Marcar como leída" aria-label={`Marcar como leída: ${notice.titulo}`}
                onClick={() => void read(notice, false)}><Check className="h-4 w-4" /></Button>}
            </div>
          </li>)}
        </ul>)}
    </div>
  </section>;
}
