'use client';

import { useEffect, useState } from 'react';
import { CalendarCheck, Clock3, Pencil, Plus, Trash2 } from 'lucide-react';
import { useConfirmation } from '@/components/common/ConfirmationProvider';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Textarea } from '@/components/ui/textarea';
import type { CardGroup, MarkType } from '@/lib/asistencia-qr';
import {
  attendanceStates, canJustify, findDailyMark, scheduleSave, weekNames,
  type AttendanceOptions, type AttendanceReview, type DailyPerson, type ScheduleDay,
} from '@/lib/attendance-review';

const api = '/api/admin/attendance-review';
const selectClass = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';

async function request<T>(params?: Record<string, string>, body?: object): Promise<T> {
  const response = await fetch(api + (params ? '?' + new URLSearchParams(params) : ''), body ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  } : { cache: 'no-store' });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error ?? 'No se pudo consultar asistencia.');
  return data;
}

function useData<T>(params?: Record<string, string>, revision = 0) {
  const key = params && new URLSearchParams(params).toString();
  const [result, setResult] = useState<{ key: string; revision: number; data?: T; error?: string }>();
  useEffect(() => {
    if (!key) return;
    let active = true;
    request<T>(Object.fromEntries(new URLSearchParams(key))).then((data) => {
      if (active) setResult({ key, revision, data });
    }).catch((err: Error) => { if (active) setResult({ key, revision, error: err.message }); });
    return () => { active = false; };
  }, [key, revision]);
  return result?.key === key && result?.revision === revision ? result : undefined;
}

export function AttendanceOperations({ view }: { view: 'jornadas' | 'revision' }) {
  const options = useData<AttendanceOptions>({ vista: 'opciones' });
  if (options?.error) return <p role="alert" className="text-sm text-destructive">{options.error}</p>;
  if (!options?.data) return <p role="status" className="text-sm text-muted-foreground">Cargando opciones…</p>;
  return view === 'jornadas' ? <Schedules options={options.data} /> : <DailyReview options={options.data} />;
}

function GroupSelect({ value, change }: { value: CardGroup; change: (group: CardGroup) => void }) {
  return <div className="space-y-1"><Label htmlFor="attendance-group">Perfil</Label>
    <select id="attendance-group" className={selectClass} value={value} onChange={(event) => change(event.target.value as CardGroup)}>
      <option value="estudiante">Estudiantes</option><option value="docente">Docentes</option>
    </select>
  </div>;
}

function DestinationSelect({ value, change, group, options }: {
  value: string; change: (target: string) => void; group: CardGroup; options: AttendanceOptions;
}) {
  return <div className="min-w-0 space-y-1"><Label htmlFor="attendance-target">{group === 'estudiante' ? 'Sección' : 'Docente'}</Label>
    <select id="attendance-target" className={selectClass} value={value} onChange={(event) => change(event.target.value)}>
      <option value="">Seleccione…</option>
      {(group === 'estudiante' ? options.secciones : options.docentes).map((item) =>
        <option key={item.id} value={item.id}>{item.nombre}</option>)}
    </select>
  </div>;
}

function Schedules({ options }: { options: AttendanceOptions }) {
  const confirm = useConfirmation();
  const [group, setGroup] = useState<CardGroup>('estudiante');
  const [year, setYear] = useState(String(options.anios[0]?.anio ?? ''));
  const [target, setTarget] = useState('');
  const [revision, setRevision] = useState(0);
  const [editor, setEditor] = useState<ScheduleDay | 'new'>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const params = target && year ? { vista: 'jornadas', grupo: group, destino: target, anio: year } : undefined;
  const result = useData<{ dias: ScheduleDay[] }>(params, revision);

  async function remove(day: number) {
    if (!await confirm({ title: 'Quitar jornada', description: weekNames[day - 1], confirmText: 'Quitar jornada', variant: 'destructive' })) return;
    setBusy(true);
    setError('');
    try {
      await request(undefined, { accion: 'quitar_jornada', grupo: group, destino: Number(target), anio: Number(year), dia: day });
      setRevision((n) => n + 1);
      setMessage('Jornada quitada.');
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo quitar la jornada.'); }
    finally { setBusy(false); }
  }

  function resetFeedback() { setError(''); setMessage(''); }
  return <section className="space-y-4">
    <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[10rem_9rem_minmax(0,24rem)_auto]">
      <GroupSelect value={group} change={(value) => { setGroup(value); setTarget(''); resetFeedback(); }} />
      <div className="space-y-1"><Label htmlFor="attendance-year">Año escolar</Label>
        <select id="attendance-year" className={selectClass} value={year} onChange={(event) => { setYear(event.target.value); resetFeedback(); }}>
          {options.anios.map((item) => <option key={item.anio} value={item.anio}>{item.anio}</option>)}
        </select>
      </div>
      <DestinationSelect value={target} change={(value) => { setTarget(value); resetFeedback(); }} group={group} options={options} />
      <Button className="justify-self-start" disabled={!params || busy} onClick={() => setEditor('new')}><Plus /> Jornada</Button>
    </div>
    {(error || result?.error) && <p role="alert" className="text-sm text-destructive">{error || result?.error}</p>}
    {message && <p role="status" className="text-sm">{message}</p>}
    {params && !result && <p role="status" className="text-sm text-muted-foreground">Cargando jornadas…</p>}
    {result?.data && <Table>
      <TableHeader><TableRow><TableHead>Día</TableHead><TableHead>Ingreso</TableHead><TableHead>Cierre</TableHead>
        <TableHead>Tolerancia</TableHead><TableHead>Acciones</TableHead></TableRow></TableHeader>
      <TableBody>
        {result.data.dias.map((item) => <TableRow key={item.dia}>
          <TableCell>{weekNames[item.dia - 1]}</TableCell><TableCell>{item.inicio}</TableCell><TableCell>{item.fin}</TableCell>
          <TableCell>{item.tolerancia} min</TableCell>
          <TableCell><div className="flex gap-1">
            <Button variant="ghost" size="icon" title="Editar jornada" aria-label={`Editar ${weekNames[item.dia - 1]}`}
              disabled={busy} onClick={() => setEditor(item)}><Pencil /></Button>
            <Button variant="ghost" size="icon" title="Quitar jornada" aria-label={`Quitar ${weekNames[item.dia - 1]}`}
              disabled={busy} onClick={() => void remove(item.dia)}><Trash2 /></Button>
          </div></TableCell>
        </TableRow>)}
        {!result.data.dias.length && <TableRow><TableCell colSpan={5}>No hay jornadas configuradas.</TableCell></TableRow>}
      </TableBody>
    </Table>}
    {editor && <ScheduleEditor group={group} year={Number(year)} target={Number(target)} initial={editor}
      close={() => setEditor(undefined)} saved={() => { setEditor(undefined); setRevision((n) => n + 1); setMessage('Jornadas guardadas.'); }} />}
  </section>;
}

function ScheduleEditor({ group, year, target, initial, close, saved }: {
  group: CardGroup; year: number; target: number; initial: ScheduleDay | 'new'; close: () => void; saved: () => void;
}) {
  const [days, setDays] = useState(initial === 'new' ? [1, 2, 3, 4, 5] : [initial.dia]);
  const [start, setStart] = useState(initial === 'new' ? '' : initial.inicio);
  const [end, setEnd] = useState(initial === 'new' ? '' : initial.fin);
  const [grace, setGrace] = useState(initial === 'new' ? '0' : String(initial.tolerancia));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function save() {
    const result = scheduleSave.safeParse({ accion: 'programar', grupo: group, anio: year, destino: target, dias: days,
      inicio: start, fin: end, tolerancia: Number(grace) });
    if (!result.success) { setError(result.error.issues[0].message); return; }
    setBusy(true);
    setError('');
    try { await request(undefined, result.data); saved(); }
    catch (err) { setError(err instanceof Error ? err.message : 'No se pudo guardar.'); }
    finally { setBusy(false); }
  }
  return <Dialog open onOpenChange={(open) => { if (!open && !busy) close(); }}>
    <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-lg">
      <DialogHeader><DialogTitle>{initial === 'new' ? 'Programar jornada' : 'Editar jornada'}</DialogTitle>
        <DialogDescription>Año escolar {year}{initial !== 'new' && ' · ' + weekNames[initial.dia - 1]}</DialogDescription>
      </DialogHeader>
      <form className="space-y-4" onSubmit={(event) => { event.preventDefault(); if (!busy) void save(); }}>
        {initial === 'new' && <fieldset className="flex flex-wrap gap-x-4 gap-y-2">
          <legend className="mb-2 text-sm font-medium">Días de la semana</legend>
          {weekNames.map((label, i) => <label key={label} className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={days.includes(i + 1)} disabled={busy} onChange={(event) =>
              setDays(event.target.checked ? [...days, i + 1] : days.filter(day => day !== i + 1))} />{label}
          </label>)}
          <p className="w-full text-xs text-muted-foreground">Si un día seleccionado ya tiene jornada, se reemplazará.</p>
        </fieldset>}
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="space-y-1"><Label htmlFor="jornada-start">Ingreso</Label><Input id="jornada-start" type="time" required value={start} onChange={e => setStart(e.target.value)} disabled={busy} /></div>
          <div className="space-y-1"><Label htmlFor="jornada-end">Cierre</Label><Input id="jornada-end" type="time" required value={end} onChange={e => setEnd(e.target.value)} disabled={busy} /></div>
          <div className="space-y-1"><Label htmlFor="jornada-grace">Tolerancia (min)</Label><Input id="jornada-grace" type="number" min={0} max={120} required value={grace} onChange={e => setGrace(e.target.value)} disabled={busy} /></div>
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={close}>Cancelar</Button>
          <Button disabled={busy || !days.length}>{busy ? 'Guardando…' : 'Guardar jornada'}</Button></div>
      </form>
    </DialogContent>
  </Dialog>;
}

type ReviewAction = { kind: 'ausencia'; ids: number[] } |
  { kind: 'justificacion_lote'; people: { id: number; version: string | null }[] } |
  { kind: 'correccion' | 'justificacion'; person: DailyPerson; tipo: MarkType };

function DailyReview({ options }: { options: AttendanceOptions }) {
  const [group, setGroup] = useState<CardGroup>('estudiante');
  const [target, setTarget] = useState('');
  const [date, setDate] = useState(options.hoy);
  const [filter, setFilter] = useState('todos');
  const [batchKind, setBatchKind] = useState<'ausencia' | 'justificacion_lote'>('ausencia');
  const [selected, setSelected] = useState<number[]>([]);
  const [action, setAction] = useState<ReviewAction>();
  const [revision, setRevision] = useState(0);
  const [message, setMessage] = useState('');
  const params = date && (group === 'docente' || target) ?
    { vista: 'revision', grupo: group, fecha: date, ...(group === 'estudiante' ? { destino: target } : {}) } : undefined;
  const result = useData<AttendanceReview>(params, revision);
  const roster = result?.data?.personas ?? [];
  const pending = (person: DailyPerson) => person.puedeCerrar && !person.entrada && !person.salida;
  const eligible = (person: DailyPerson) => batchKind === 'ausencia' ? pending(person) :
    person.entrada?.estado !== 'presente' && canJustify(person);
  const allowed = roster.filter(eligible).map(p => p.id);
  const selection = selected.filter(id => allowed.includes(id));
  const visible = roster.filter(person => filter === 'todos' || (filter === 'sin_marcar' ? !person.entrada : person.entrada?.estado === filter));
  const visiblePending = visible.filter(eligible).map(p => p.id);
  const allChecked = !!visiblePending.length && visiblePending.every(id => selection.includes(id));
  function reset() { setSelected([]); setMessage(''); }

  return <section className="space-y-4">
    <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-[10rem_11rem_minmax(0,23rem)_12rem_auto]">
      <GroupSelect value={group} change={(value) => { setGroup(value); setTarget(''); reset(); }} />
      <div className="space-y-1"><Label htmlFor="attendance-date">Fecha</Label>
        <Input id="attendance-date" type="date" value={date} max={options.hoy} onChange={event => { setDate(event.target.value); reset(); }} />
      </div>
      {group === 'estudiante' && <DestinationSelect value={target} change={(value) => { setTarget(value); reset(); }} group={group} options={options} />}
      <div className="space-y-1"><Label htmlFor="attendance-filter">Estado de entrada</Label>
        <select id="attendance-filter" className={selectClass} value={filter} onChange={event => { setFilter(event.target.value); setSelected([]); }}>
          <option value="todos">Todos</option><option value="sin_marcar">Sin marcar</option>
          {Object.entries(attendanceStates).map(([state, label]) => <option key={state} value={state}>{label}</option>)}
        </select>
      </div>
      <Button variant="outline" className="justify-self-start" disabled={!params} onClick={() => { reset(); setRevision(n => n + 1); }}>Actualizar</Button>
    </div>
    {params && !result && <p role="status" className="text-sm text-muted-foreground">Cargando revisión…</p>}
    {result?.error && <p role="alert" className="text-sm text-destructive">{result.error}</p>}
    {message && <p role="status" className="text-sm">{message}</p>}
    {result?.data && <>
      <div className="flex flex-wrap items-center justify-between gap-3 border-y py-3">
        <div className="flex flex-wrap items-center gap-2">
          <Label htmlFor="attendance-batch">Acción en bloque</Label>
          <select id="attendance-batch" className="h-10 rounded-md border border-input bg-background px-3 text-sm"
            value={batchKind} onChange={event => { setBatchKind(event.target.value as typeof batchKind); setSelected([]); }}>
            <option value="ausencia">Confirmar faltas</option><option value="justificacion_lote">Justificar</option>
          </select>
          <p className="text-sm text-muted-foreground">{allowed.length} disponibles · {selection.length} seleccionados</p>
        </div>
        <Button disabled={!selection.length} onClick={() => setAction(batchKind === 'ausencia' ? { kind: 'ausencia', ids: selection } :
          { kind: 'justificacion_lote', people: roster.filter(person => selection.includes(person.id))
            .map(person => ({ id: person.id, version: person.entrada?.version ?? null })) })}>
          <CalendarCheck /> {batchKind === 'ausencia' ? 'Confirmar faltas' : 'Justificar seleccionados'}
        </Button>
      </div>
      <Table>
        <TableHeader><TableRow>
          <TableHead><input type="checkbox" aria-label="Seleccionar casos visibles" disabled={!visiblePending.length} checked={allChecked}
            onChange={() => setSelected(allChecked ? [] : visiblePending)} /></TableHead>
          <TableHead>Persona</TableHead><TableHead>Jornada</TableHead><TableHead>Entrada</TableHead><TableHead>Salida</TableHead>
          <TableHead>Estado</TableHead><TableHead>Acciones</TableHead>
        </TableRow></TableHeader>
        <TableBody>
          {visible.map(person => <TableRow key={person.id}>
            <TableCell><input type="checkbox" aria-label={`Seleccionar ${batchKind === 'ausencia' ? 'falta' : 'justificación'} de ${person.nombre}`} disabled={!eligible(person)}
              checked={selection.includes(person.id)} onChange={event =>
                setSelected(event.target.checked ? [...selection, person.id] : selection.filter(id => id !== person.id))} /></TableCell>
            <TableCell className="min-w-36 font-medium">{person.nombre}</TableCell>
            <TableCell>{person.jornada ? `${person.jornada.inicio} a ${person.jornada.fin}` : 'Sin jornada'}</TableCell>
            <TableCell>{person.entrada?.hora?.slice(0, 5) ?? '—'}</TableCell>
            <TableCell>{person.salida?.hora?.slice(0, 5) ?? (person.entrada?.hora ? 'Pendiente' : '—')}</TableCell>
            <TableCell><Badge variant="outline">{person.entrada ? attendanceStates[person.entrada.estado] : 'Sin marcar'}</Badge></TableCell>
            <TableCell><div className="flex flex-wrap gap-1">
              <Button variant="ghost" size="sm" onClick={() => setAction({ kind: 'correccion', person, tipo: 'entrada' })}><Clock3 /> Entrada</Button>
              <Button variant="ghost" size="sm" onClick={() => setAction({ kind: 'correccion', person, tipo: 'salida' })}><Clock3 /> Salida</Button>
              <Button variant="ghost" size="sm" disabled={!canJustify(person)}
                onClick={() => setAction({ kind: 'justificacion', person, tipo: 'entrada' })}>Justificar</Button>
            </div></TableCell>
          </TableRow>)}
          {!visible.length && <TableRow><TableCell colSpan={7}>No hay personas para esta selección.</TableCell></TableRow>}
        </TableBody>
      </Table>
    </>}
    {action && <ReviewDialog action={action} group={group} target={group === 'estudiante' ? Number(target) : undefined} date={date}
      close={() => setAction(undefined)} saved={(total) => { setAction(undefined); setSelected([]); setRevision(n => n + 1);
        setMessage(action.kind === 'ausencia' ? `Faltas confirmadas: ${total}.` :
          action.kind === 'justificacion_lote' ? `Justificaciones aprobadas: ${total}.` : 'Revisión guardada.'); }} />}
  </section>;
}

function ReviewDialog({ action, group, target, date, close, saved }: {
  action: ReviewAction; group: CardGroup; target?: number; date: string; close: () => void; saved: (total: number) => void;
}) {
  const previous = action.kind !== 'ausencia' && action.kind !== 'justificacion_lote' && findDailyMark(action.person, action.tipo);
  const [reason, setReason] = useState(action.kind === 'ausencia' ? 'Cierre de asistencia' : '');
  const [time, setTime] = useState(previous ? previous.hora?.slice(0, 5) ?? '' : '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const title = action.kind === 'ausencia' ? 'Confirmar faltas' : action.kind === 'justificacion_lote' ? 'Justificar seleccionados' :
    action.kind === 'justificacion' ? 'Justificar asistencia' : `Corregir ${action.tipo}`;
  async function submit() {
    setBusy(true);
    setError('');
    const payload = action.kind === 'ausencia' ? { personas: action.ids } : action.kind === 'justificacion_lote' ? { personas: action.people } :
      { persona: action.person.id, version: previous ? previous.version : null, ...(action.kind === 'correccion' ? { hora: time, tipo: action.tipo } : {}) };
    try {
      const { total } = await request<{ total: number }>(undefined, {
        accion: action.kind, grupo: group, destino: target, fecha: date, motivo: reason.trim(), ...payload,
      });
      saved(total);
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo guardar la revisión.'); }
    finally { setBusy(false); }
  }
  return <Dialog open onOpenChange={(open) => { if (!open && !busy) close(); }}>
    <DialogContent className="w-[calc(100%-2rem)] rounded-lg">
      <DialogHeader><DialogTitle>{title}</DialogTitle>
        <DialogDescription>{date.split('-').reverse().join('/')} · {action.kind === 'ausencia' ? `${action.ids.length} seleccionados` :
          action.kind === 'justificacion_lote' ? `${action.people.length} seleccionados` : action.person.nombre}</DialogDescription>
      </DialogHeader>
      <form className="space-y-4" onSubmit={event => { event.preventDefault(); if (!busy) void submit(); }}>
        {action.kind === 'correccion' && <div className="space-y-1"><Label htmlFor="review-time">Hora correcta (Lima)</Label>
          <Input id="review-time" type="time" value={time} onChange={event => setTime(event.target.value)} required disabled={busy} /></div>}
        <div className="space-y-1"><Label htmlFor="review-reason">Motivo</Label>
          <Textarea id="review-reason" required minLength={3} maxLength={300} value={reason} onChange={event => setReason(event.target.value)} disabled={busy} />
        </div>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2"><Button type="button" variant="outline" disabled={busy} onClick={close}>Cancelar</Button>
          <Button disabled={busy || reason.trim().length < 3}>{busy ? 'Guardando…' : title}</Button></div>
      </form>
    </DialogContent>
  </Dialog>;
}
