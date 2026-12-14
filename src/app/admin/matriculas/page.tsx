'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight, ClipboardList, Plus } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { PageTitle } from '@/components/common/PageTitle';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { departureSchema, enrollmentSchema, entryLabels, enrollmentStates, type DepartureInput, type EnrollmentData, type EnrollmentInput } from '@/lib/enrollment';

const selectClass = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';
const pageSize = 20;
type RecordRow = EnrollmentData['enrollments'][number];

async function request(url: string, init?: RequestInit) {
  const res = await fetch(url, init);
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'No se pudo completar la operación.');
  return data;
}

function dateInLima() {
  return new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima' }).format(new Date());
}

export default function EnrollmentPage() {
  const [data, setData] = useState<EnrollmentData>();
  const [year, setYear] = useState('');
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [requestedPage, setRequestedPage] = useState(1);
  const [form, setForm] = useState<'new' | 'exit' | null>(null);
  const [selected, setSelected] = useState<RecordRow | null>(null);

  useEffect(() => {
    const abort = new AbortController();
    setLoading(true);
    setError('');
    request('/api/matriculas' + (year ? '?anio=' + year : ''), { signal: abort.signal })
      .then((result) => { if (!abort.signal.aborted) setData(result); })
      .catch((err: Error) => { if (!abort.signal.aborted) setError(err.message); })
      .finally(() => { if (!abort.signal.aborted) setLoading(false); });
    return () => abort.abort();
  }, [year, revision]);

  function completed(message: string) {
    setForm(null);
    setSelected(null);
    setNotice(message);
    setRevision((value) => value + 1);
  }

  const config = data?.years.find((item) => item.anio === data.anio);
  const rows = data?.enrollments.filter((row) =>
    (row.nombre + ' ' + row.dni).toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())) ?? [];
  const pageCount = Math.max(1, Math.ceil(rows.length / pageSize));
  const page = Math.min(requestedPage, pageCount);
  const start = (page - 1) * pageSize;

  return <div className="space-y-5">
    <PageTitle title="Matrículas" icon={ClipboardList}>
      <Button disabled={loading || !!error || !config?.activo || !data?.students.length || !data.sections.some((s) => s.ocupadas < s.capacidad_max)}
        onClick={() => setForm('new')}><Plus className="mr-2 h-4 w-4" /> Nueva matrícula</Button>
    </PageTitle>
    <div className="grid items-end gap-3 sm:grid-cols-[12rem_minmax(0,22rem)]">
      <div className="space-y-1"><Label htmlFor="enrollment-year">Año escolar</Label>
        <select id="enrollment-year" className={selectClass} value={year || data?.anio || ''} disabled={loading || !data?.years.length}
          onChange={(event) => { setYear(event.target.value); setNotice(''); setRequestedPage(1); }}>
          {!data?.years.length && <option value="">Sin años configurados</option>}
          {data?.years.map((item) => <option key={item.anio} value={item.anio}>{item.anio}{item.activo ? ' (activo)' : ''}</option>)}
        </select>
      </div>
      <div className="space-y-1"><Label htmlFor="enrollment-search">Buscar estudiante</Label>
        <Input id="enrollment-search" placeholder="Nombre o DNI" value={search} onChange={(event) => {
          setSearch(event.target.value); setRequestedPage(1);
        }} />
      </div>
    </div>
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error} <Button variant="outline" size="sm" onClick={() => setRevision((v) => v + 1)}>Reintentar</Button></p>}
    {loading && <p role="status" className="text-sm text-muted-foreground">Cargando matrículas…</p>}
    {!loading && !error && data && <>
      {!config?.activo && <p className="text-sm">Para registrar ingresos, seleccione el <Link className="underline" href="/admin/settings/school-year">año escolar activo</Link>.</p>}
      {config?.activo && !data.students.length && <p className="text-sm">No hay estudiantes activos pendientes de matrícula. <Link className="underline" href="/admin/users">Ir a Usuarios</Link></p>}
      {config?.activo && !data.sections.some((s) => s.ocupadas < s.capacidad_max) && <p className="text-sm">No hay secciones con vacantes. <Link className="underline" href="/admin/sections">Ir a Grados y secciones</Link></p>}
      <Table>
        <TableHeader><TableRow>{['Estudiante', 'Sección', 'Ingreso', 'Estado', 'Acciones'].map((label) => <TableHead key={label}>{label}</TableHead>)}</TableRow></TableHeader>
        <TableBody>
          {rows.slice(start, start + pageSize).map((row) => <TableRow key={row.id}>
            <TableCell className="font-medium">{row.nombre}<span className="block text-xs text-muted-foreground">{row.dni}</span></TableCell>
            <TableCell className="capitalize">{row.grado}° {row.seccion} · {row.nivel}</TableCell>
            <TableCell>{entryLabels[row.tipo_ingreso]}<span className="block text-xs text-muted-foreground">{row.fecha_matricula}</span></TableCell>
            <TableCell><Badge variant={row.estado === 'activo' ? 'default' : 'secondary'}>{enrollmentStates[row.estado]}</Badge></TableCell>
            <TableCell><div className="flex flex-wrap gap-1">
              <Button size="sm" variant="ghost" onClick={() => setSelected(row)}>Ver ficha</Button>
              {row.estado === 'activo' && <Button size="sm" variant="outline" onClick={() => { setSelected(row); setForm('exit'); }}>Registrar salida</Button>}
            </div></TableCell>
          </TableRow>)}
          {!rows.length && <TableRow><TableCell colSpan={5} className="text-center text-muted-foreground">No se encontraron matrículas.</TableCell></TableRow>}
        </TableBody>
      </Table>
      {rows.length > pageSize && <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-sm text-muted-foreground">{start + 1} a {Math.min(start + pageSize, rows.length)} de {rows.length} matrículas</p>
        <div className="flex items-center gap-2">
          <Button size="icon" variant="outline" aria-label="Página anterior" title="Página anterior" disabled={page === 1}
            onClick={() => setRequestedPage(page - 1)}><ChevronLeft /></Button>
          <Button size="icon" variant="outline" aria-label="Página siguiente" title="Página siguiente" disabled={page === pageCount}
            onClick={() => setRequestedPage(page + 1)}><ChevronRight /></Button>
        </div>
      </div>}
    </>}
    <Dialog open={!!form || !!selected} onOpenChange={(open) => { if (!open) { setForm(null); setSelected(null); } }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader><DialogTitle>{form === 'new' ? 'Nueva matrícula' : form === 'exit' ? 'Registrar salida' : 'Ficha de matrícula'}</DialogTitle>
          <DialogDescription>{selected?.nombre ?? (data?.anio ? 'Año escolar ' + data.anio : '')}</DialogDescription>
        </DialogHeader>
        {form === 'new' && data && config && <EntryForm data={data} config={config} done={completed} />}
        {form === 'exit' && selected && <ExitForm row={selected} done={completed} />}
        {!form && selected && <dl className="grid gap-3 text-sm sm:grid-cols-2">
          {[
            ['Tipo de ingreso', entryLabels[selected.tipo_ingreso]], ['Fecha de matrícula', selected.fecha_matricula],
            ['Colegio de origen', selected.colegio_origen], ['Código modular', selected.codigo_modular_origen],
            ['Bimestre de ingreso', selected.bimestre_ingreso], ['Primer mes de cobro', selected.mes_inicio_cobro],
            ['Fecha de salida', selected.fecha_retiro], ['Motivo de salida', selected.motivo_retiro],
            ['Observaciones', selected.observaciones], ['Notas previas', summarizeNotes(selected.notas_bimestres_ant)],
          ].filter(([, value]) => value != null).map(([label, value]) => <div key={label} className="break-words"><dt className="text-muted-foreground">{label}</dt><dd>{value}</dd></div>)}
        </dl>}
      </DialogContent>
    </Dialog>
  </div>;
}

function summarizeNotes(notes: unknown) {
  if (notes == null) return null;
  if (typeof notes === 'string') return notes;
  if (typeof notes === 'object' && 'resumen' in notes && typeof notes.resumen === 'string') return notes.resumen;
  return JSON.stringify(notes);
}

function EntryForm({ data, config, done }: { data: EnrollmentData; config: EnrollmentData['years'][number]; done: (message: string) => void }) {
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');
  const today = dateInLima();
  const form = useForm<EnrollmentInput>({
    resolver: zodResolver(enrollmentSchema),
    defaultValues: { anio: config.anio, tipo_ingreso: 'nuevo', cuota_ingreso_aplicada: false,
      fecha_matricula: today.startsWith(String(config.anio)) ? today : config.inicio },
  });
  const role = form.watch('tipo_ingreso');
  const studentId = form.watch('id_estudiante');
  const filter = query.trim().toLocaleLowerCase();
  const students = data.students.filter((s) => s.id === studentId || (s.nombre + ' ' + s.dni).toLocaleLowerCase().includes(filter));
  function fieldError(name: keyof EnrollmentInput) {
    const message = form.formState.errors[name]?.message;
    return message && <p className="text-xs text-destructive">{message}</p>;
  }
  const submit = form.handleSubmit(async (value) => {
    setError('');
    try {
      await request('/api/matriculas', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) });
      done('Matrícula registrada y cuotas generadas.');
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo matricular.'); }
  });
  return <form onSubmit={submit} className="space-y-4">
    <div className="space-y-1"><Label htmlFor="student">Estudiante</Label>
      <Input aria-label="Filtrar estudiantes por nombre o DNI" placeholder="Filtrar por nombre o DNI" value={query} onChange={(e) => setQuery(e.target.value)} />
      <select id="student" className={selectClass} required defaultValue="" {...form.register('id_estudiante', { valueAsNumber: true })}>
        <option value="">Seleccione un estudiante</option>
        {students.map((s) => <option key={s.id} value={s.id}>{s.nombre} · {s.dni}</option>)}
      </select>{fieldError('id_estudiante')}
    </div>
    <div className="space-y-1"><Label htmlFor="section">Grado y sección</Label>
      <select id="section" className={selectClass} required defaultValue="" {...form.register('id_grado_seccion', { valueAsNumber: true })}>
        <option value="">Seleccione una sección</option>
        {data.sections.map((s) => <option key={s.id} value={s.id} disabled={s.ocupadas >= s.capacidad_max}>
          {s.nivel === 'primaria' ? 'Primaria' : 'Secundaria'} · {s.grado}° {s.seccion} ({Math.max(0, s.capacidad_max - s.ocupadas)} vacantes)
        </option>)}
      </select>{fieldError('id_grado_seccion')}
    </div>
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1"><Label htmlFor="entry-type">Tipo de ingreso</Label>
        <select id="entry-type" className={selectClass} {...form.register('tipo_ingreso')}>
          {Object.entries(entryLabels).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
      </div>
      <div className="space-y-1"><Label htmlFor="entry-date">Fecha de matrícula</Label>
        <Input id="entry-date" type="date" required {...form.register('fecha_matricula')} />{fieldError('fecha_matricula')}
      </div>
    </div>
    {role === 'nuevo' && <Label className="flex items-center gap-2"><input type="checkbox" {...form.register('cuota_ingreso_aplicada')} /> Aplicar cuota de ingreso</Label>}
    {role === 'traslado_entrada' && <fieldset className="space-y-3 border-t pt-3">
      <legend className="text-sm font-medium">Datos del traslado</legend>
      <div className="space-y-1"><Label htmlFor="origin">Colegio de origen</Label>
        <Input id="origin" maxLength={200} {...form.register('colegio_origen')} />{fieldError('colegio_origen')}
      </div>
      <div className="space-y-1"><Label htmlFor="modular">Código modular (opcional)</Label>
        <Input id="modular" maxLength={20} {...form.register('codigo_modular_origen')} />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1"><Label htmlFor="term">Bimestre de ingreso</Label>
          <Input id="term" required type="number" min={1} max={4} {...form.register('bimestre_ingreso', { shouldUnregister: true, valueAsNumber: true })} />{fieldError('bimestre_ingreso')}
        </div>
        <div className="space-y-1"><Label htmlFor="start-month">Primer mes de cobro</Label>
          <select id="start-month" required defaultValue="" className={selectClass} {...form.register('mes_inicio_cobro', { shouldUnregister: true, valueAsNumber: true })}>
            <option value="">Seleccione un mes</option>
            {Array.from({ length: 12 }, (_, i) => <option key={i} value={i + 1}>{new Intl.DateTimeFormat('es-PE', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2020, i, 1)))}</option>)}
          </select>{fieldError('mes_inicio_cobro')}
        </div>
      </div>
      <div className="space-y-1"><Label htmlFor="prior-notes">Notas de bimestres anteriores (opcional)</Label>
        <Textarea id="prior-notes" maxLength={8000} {...form.register('notas_bimestres_ant')} />
      </div>
    </fieldset>}
    <div className="space-y-1"><Label htmlFor="observations">Observaciones (opcional)</Label>
      <Textarea id="observations" maxLength={2000} {...form.register('observaciones')} />
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <Button type="submit" disabled={form.formState.isSubmitting}>Registrar matrícula</Button>
  </form>;
}

function ExitForm({ row, done }: { row: RecordRow; done: (message: string) => void }) {
  const [error, setError] = useState('');
  const form = useForm<DepartureInput>({ resolver: zodResolver(departureSchema),
    defaultValues: { id: row.id, estado: 'trasladado_salida', fecha_retiro: dateInLima() } });
  return <form className="space-y-4" onSubmit={form.handleSubmit(async (value) => {
    setError('');
    try {
      await request('/api/matriculas', { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) });
      done('Salida registrada. Se conservaron la matrícula y su historial.');
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo registrar la salida.'); }
  })}>
    <p className="text-sm text-muted-foreground">Se anularán las pensiones pendientes de los meses posteriores a la salida. Los pagos registrados se conservan.</p>
    <div className="space-y-1"><Label htmlFor="exit-type">Tipo de salida</Label>
      <select id="exit-type" className={selectClass} {...form.register('estado')}>
        <option value="trasladado_salida">Traslado de salida</option><option value="retirado">Retiro</option>
      </select>
    </div>
    <div className="space-y-1"><Label htmlFor="exit-date">Fecha de salida</Label>
      <Input id="exit-date" required type="date" min={row.fecha_matricula} max={row.fecha_matricula.slice(0, 4) + '-12-31'} {...form.register('fecha_retiro')} />
      <p className="text-xs text-destructive">{form.formState.errors.fecha_retiro?.message}</p>
    </div>
    <div className="space-y-1"><Label htmlFor="exit-reason">Motivo</Label>
      <Textarea id="exit-reason" required maxLength={300} {...form.register('motivo_retiro')} />
      <p className="text-xs text-destructive">{form.formState.errors.motivo_retiro?.message}</p>
    </div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
    <Button type="submit" disabled={form.formState.isSubmitting}>Confirmar salida</Button>
  </form>;
}
