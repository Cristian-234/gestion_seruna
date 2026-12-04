'use client';

import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { ClipboardList, Plus } from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { incidentKinds, observationKinds, seriousness, type Incident, type StudentRecordDetail, type StudentRecordEnrollment } from '@/lib/student-records';

const api = '/api/expediente-convivencia';
const selectClass = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';
type Directory = { students: StudentRecordEnrollment[]; years: { anio: number; activo: number }[]; anio: number | null };
type Operation = { kind: 'observacion' | 'incidencia' } | { kind: 'seguimiento'; incident: Incident };

async function request<T>(query: string, body?: object): Promise<T> {
  const response = await fetch(api + query, { cache: 'no-store',
    ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'No se pudo completar la operación.');
  return data;
}

function useData<T>(query: string | null, revision: number) {
  const key = query === null ? null : query + '#' + revision;
  const [result, setResult] = useState<{ key: string; data?: T; error?: string }>();
  useEffect(() => {
    if (query === null || key === null) return;
    let current = true;
    request<T>(query).then((data) => { if (current) setResult({ key, data }); })
      .catch((error: Error) => { if (current) setResult({ key, error: error.message }); });
    return () => { current = false; };
  }, [query, key]);
  return result?.key === key ? result : undefined;
}

function Field({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return <div className="space-y-1"><Label htmlFor={id}>{label}</Label>{children}</div>;
}

export function StudentRecords({ admin = false }: { admin?: boolean }) {
  const [year, setYear] = useState('');
  const [student, setStudent] = useState<number>();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [revision, setRevision] = useState(0);
  const [notice, setNotice] = useState('');
  const [tab, setTab] = useState<'observacion' | 'incidencia'>('observacion');
  const [operation, setOperation] = useState<Operation>();
  const directoryQuery = new URLSearchParams({ q: query });
  if (year) directoryQuery.set('anio', year);
  const directory = useData<Directory>(student ? null : '?' + directoryQuery, revision);
  const detail = useData<StudentRecordDetail>(student ? '?matricula=' + student : null, revision);
  const info = detail?.data;
  const list = directory?.data;
  const error = detail?.error || directory?.error;
  const loading = student ? !detail : !directory;
  return <div className="space-y-5">
    <PageTitle title="Observaciones e incidencias" icon={ClipboardList}>
      {student && <Button variant="outline" onClick={() => { setStudent(undefined); setNotice(''); }}>Volver al directorio</Button>}
      {info?.alumno.editable && <Button onClick={() => setOperation({ kind: tab })}>
        <Plus className="mr-2 h-4 w-4" />{tab === 'observacion' ? 'Nueva observación' : 'Nueva incidencia'}
      </Button>}
    </PageTitle>
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error} <Button variant="outline" size="sm" onClick={() => setRevision((v) => v + 1)}>Reintentar</Button></p>}
    {loading && <p role="status" className="text-sm text-muted-foreground">Cargando…</p>}
    {!student && list && <>
      <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); setQuery(search.trim()); }}>
        <Field id="record-year" label="Año escolar"><select id="record-year" className={selectClass} value={year || list.anio || ''}
          onChange={(e) => setYear(e.target.value)}>
          {!list.years.length && <option value="">Sin años</option>}
          {list.years.map((y) => <option key={y.anio} value={y.anio}>{y.anio}{y.activo ? ' (activo)' : ''}</option>)}
        </select></Field>
        <Field id="record-search" label="Estudiante"><Input id="record-search" placeholder="Nombre o DNI" value={search}
          maxLength={100} onChange={(e) => setSearch(e.target.value)} /></Field>
        <Button type="submit" variant="outline">Buscar</Button>
      </form>
      <Table>
        <TableHeader><TableRow><TableHead>Estudiante</TableHead><TableHead>Sección</TableHead><TableHead>Acción</TableHead></TableRow></TableHeader>
        <TableBody>{list.students.map((row) => <TableRow key={row.id}>
          <TableCell className="font-medium">{row.nombre}<span className="block text-xs text-muted-foreground">{row.dni}</span></TableCell>
          <TableCell className="capitalize">{row.grado}° {row.seccion} · {row.nivel}
            {!row.editable && <span className="block text-xs text-muted-foreground">Solo lectura</span>}</TableCell>
          <TableCell><Button variant="outline" size="sm" onClick={() => { setStudent(row.id); setTab('observacion'); }}>Abrir registro</Button></TableCell>
        </TableRow>)}
        {!list.students.length && <TableRow><TableCell colSpan={3}>No se encontraron estudiantes para este año.</TableCell></TableRow>}</TableBody>
      </Table>
      {list.students.length === 50 && <p className="text-sm text-muted-foreground">Se muestran 50 resultados. Busca por nombre o DNI para acotar la lista.</p>}
    </>}
    {info && <>
      <div className="border-b pb-3"><h2 className="text-xl font-semibold break-words">{info.alumno.nombre}</h2>
        <p className="text-sm text-muted-foreground capitalize">{info.alumno.grado}° {info.alumno.seccion} · {info.alumno.nivel} · {info.alumno.anio}
          {!info.alumno.editable && ' · Solo lectura para nuevos registros'}</p>
      </div>
      <Tabs value={tab} onValueChange={(v) => { setTab(v as typeof tab); setNotice(''); }}><TabsList>
        <TabsTrigger value="observacion">Observaciones</TabsTrigger><TabsTrigger value="incidencia">Incidencias</TabsTrigger>
      </TabsList></Tabs>
      {tab === 'observacion' ? <ul className="divide-y">
        {info.observaciones.map((o) => <li className="space-y-2 py-3" key={o.id}>
          <div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{observationKinds[o.tipo]}</Badge>
            <span className="text-sm text-muted-foreground">{o.fecha}{o.bimestre ? ' · Bimestre ' + o.bimestre : ''}{o.docente ? ' · ' + o.docente : ''}</span>
            <Badge variant="secondary">{o.visible_apoderado ? 'Visibilidad familiar permitida' : 'Interna'}</Badge></div>
          <p className="whitespace-pre-wrap break-words text-sm">{o.contenido}</p>
        </li>)}
        {!info.observaciones.length && <li className="py-3 text-sm text-muted-foreground">No hay observaciones registradas.</li>}
      </ul> : <ul className="divide-y">
        {info.incidencias.map((i) => <li className="space-y-2 py-3" key={i.id}>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={i.nivel_gravedad === 'grave' ? 'destructive' : 'outline'}>{seriousness[i.nivel_gravedad]}</Badge>
            <span className="text-sm font-semibold">{incidentKinds[i.tipo]}</span>
            <span className="text-sm text-muted-foreground">{i.fecha}{i.docente ? ' · ' + i.docente : ''}</span>
          </div>
          <p className="whitespace-pre-wrap break-words text-sm">{i.descripcion}</p>
          {i.medida_tomada && <p className="whitespace-pre-wrap break-words text-sm"><strong>Medida:</strong> {i.medida_tomada}</p>}
          {i.observacion_seguim && <p className="whitespace-pre-wrap break-words text-sm"><strong>Seguimiento:</strong> {i.observacion_seguim}</p>}
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{i.notificado_apoderado ? 'Apoderado notificado' : 'Sin aviso registrado'}</Badge>
            {i.fecha_notif_apo && <span className="text-xs text-muted-foreground">{i.fecha_notif_apo}</span>}
            {admin && <Button variant="outline" size="sm" onClick={() => setOperation({ kind: 'seguimiento', incident: i })}>Actualizar seguimiento</Button>}
          </div>
        </li>)}
        {!info.incidencias.length && <li className="py-3 text-sm text-muted-foreground">No hay incidencias registradas.</li>}
      </ul>}
    </>}
    {operation && info && <RecordDialog operation={operation} student={info.alumno} close={() => setOperation(undefined)} saved={(text) => {
      setOperation(undefined); setNotice(text); setRevision((r) => r + 1);
    }} />}
  </div>;
}

function RecordDialog({ operation, student, close, saved }: {
  operation: Operation; student: StudentRecordEnrollment; close: () => void; saved: (text: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const title = { observacion: 'Nueva observación', incidencia: 'Nueva incidencia', seguimiento: 'Actualizar seguimiento' }[operation.kind];
  const incident = operation.kind === 'seguimiento' ? operation.incident : undefined;
  const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima' }).format(new Date());
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const values = Object.fromEntries(new FormData(event.currentTarget));
    const body = operation.kind === 'observacion' ? { ...values, action: operation.kind, matricula: student.id,
      bimestre: values.bimestre ? Number(values.bimestre) : null, visible_apoderado: values.visible_apoderado === 'on' }
      : operation.kind === 'incidencia' ? { ...values, action: operation.kind, matricula: student.id, fecha: values.fecha || null }
        : { ...values, action: operation.kind, id: incident?.id, notificado: values.notificado === 'on' };
    setBusy(true);
    setError('');
    try {
      await request('', body);
      saved(operation.kind === 'observacion' ? 'Observación registrada.' : operation.kind === 'incidencia' ? 'Incidencia registrada.' : 'Seguimiento actualizado.');
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo guardar.'); }
    finally { setBusy(false); }
  }
  return <Dialog open onOpenChange={(open) => { if (!open && !busy) close(); }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
      <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>{student.nombre} · {student.anio}</DialogDescription></DialogHeader>
      <form className="space-y-4" onSubmit={submit}>
        <fieldset disabled={busy} className="space-y-4">
          {operation.kind !== 'seguimiento' && <Field id="record-kind" label="Tipo"><select id="record-kind" name="tipo" className={selectClass}>
            {Object.entries(operation.kind === 'observacion' ? observationKinds : incidentKinds)
              .map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select></Field>}
          {operation.kind === 'observacion' ? <>
            <Field id="record-term" label="Bimestre (opcional)"><select id="record-term" name="bimestre" className={selectClass}>
              <option value="">Sin bimestre</option>{[1, 2, 3, 4].map((b) => <option key={b} value={b}>Bimestre {b}</option>)}
            </select></Field>
            <Field id="record-content" label="Observación"><Textarea id="record-content" name="contenido" required maxLength={3000} /></Field>
            <Label className="flex items-start gap-2"><input name="visible_apoderado" type="checkbox" /> Permitir visibilidad para apoderados autorizados</Label>
          </> : <>
            {operation.kind === 'incidencia' && <>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field id="incident-severity" label="Gravedad"><select id="incident-severity" name="gravedad" className={selectClass}>
                  {Object.entries(seriousness).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select></Field>
                <Field id="incident-date" label="Fecha de la incidencia"><Input id="incident-date" name="fecha" type="date"
                  min={student.anio + '-01-01'} max={today < student.anio + '-12-31' ? today : student.anio + '-12-31'}
                  defaultValue={today.startsWith(String(student.anio)) ? today : ''} required /></Field>
              </div>
              <Field id="incident-description" label="Descripción"><Textarea id="incident-description" name="descripcion" required maxLength={3000} /></Field>
            </>}
            <Field id="incident-measure" label="Medida tomada"><Textarea id="incident-measure" name="medida" maxLength={3000} defaultValue={incident?.medida_tomada ?? ''} /></Field>
            {incident && <>
              <Field id="incident-followup" label="Seguimiento"><Textarea id="incident-followup" name="seguimiento" maxLength={3000} defaultValue={incident.observacion_seguim ?? ''} /></Field>
              <Label className="flex items-start gap-2"><input name="notificado" type="checkbox" defaultChecked={!!incident.notificado_apoderado} /> Ya se informó al apoderado</Label>
            </>}
          </>}
        </fieldset>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</Button>
      </form>
    </DialogContent>
  </Dialog>;
}
