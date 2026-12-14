'use client';

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { BookOpen, Plus, Trash2 } from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { areaLevels, matchesLevel, type AcademicArea, type AcademicCapability, type AcademicCatalog, type AcademicCourse, type AcademicSection } from '@/lib/academico';
import { scheduleBlockLimit, weekdays } from '@/lib/school-schedule';

const endpoint = '/api/academico';
const selectClass = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';
type Editor = { type: 'area'; row?: AcademicArea } | { type: 'curso'; row?: AcademicCourse };

function sectionLabel(s: AcademicSection) {
  return `${s.grado}° ${s.seccion} · ${areaLevels[s.nivel]}`;
}
async function request<T>(query: string, body?: object): Promise<T> {
  const response = await fetch(endpoint + query, { cache: 'no-store',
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
    let valid = true;
    request<T>(query).then((data) => { if (valid) setResult({ key, data }); })
      .catch((error: Error) => { if (valid) setResult({ key, error: error.message }); });
    return () => { valid = false; };
  }, [key, query]);
  return result?.key === key ? result : undefined;
}

function Field({ name, label, children }: { name: string; label: string; children: ReactNode }) {
  return <div className="space-y-1"><Label htmlFor={name}>{label}</Label>{children}</div>;
}

export default function AcademicPage() {
  const [tab, setTab] = useState('cursos');
  const [year, setYear] = useState<number>();
  const [sectionId, setSectionId] = useState<number>();
  const [revision, setRevision] = useState(0);
  const [edit, setEdit] = useState<Editor>();
  const [capabilityArea, setCapabilityArea] = useState<AcademicArea>();
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const catalogState = useData<AcademicCatalog>('', revision);
  const catalog = catalogState?.data;
  const activeYear = year ?? catalog?.years[0]?.anio;
  const section = catalog?.sections.find((s) => s.id === sectionId) ?? catalog?.sections.find((s) => s.activo) ?? catalog?.sections[0];
  const query = tab === 'cursos' && section && activeYear ? `?seccion=${section.id}&anio=${activeYear}` : null;
  const courseState = useData<{ courses: AcademicCourse[] }>(query, revision);
  const courses = courseState?.data?.courses ?? [];
  const available = section ? catalog?.areas.filter((a) => a.activo && matchesLevel(a.nivel, section.nivel) &&
    !courses.some((c) => c.id_area === a.id)) ?? [] : [];
  const error = catalogState?.error ?? courseState?.error;
  const loading = !catalogState || (!!query && !courseState);
  const areaRows = catalog?.areas.filter((a) =>
    (a.nombre + ' ' + a.codigo_siagie).toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())) ?? [];

  return <div className="space-y-5">
    <PageTitle title="Académico" icon={BookOpen}>
      <Button disabled={loading || !!error || (tab === 'cursos' && (!section?.activo || !activeYear || !available.length))}
        onClick={() => setEdit(tab === 'areas' ? { type: 'area' } : { type: 'curso' })}>
        <Plus className="mr-2 h-4 w-4" /> {tab === 'areas' ? 'Nueva área' : 'Nuevo curso'}
      </Button>
    </PageTitle>
    <Tabs value={tab} onValueChange={(value) => { setTab(value); setNotice(''); }}>
      <TabsList><TabsTrigger value="cursos">Cursos por sección</TabsTrigger><TabsTrigger value="areas">Áreas curriculares</TabsTrigger></TabsList>
    </Tabs>
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error} <Button variant="outline" size="sm" onClick={() => setRevision((r) => r + 1)}>Reintentar</Button></p>}
    {catalog && tab === 'cursos' && <div className="grid gap-3 sm:grid-cols-[12rem_minmax(0,20rem)]">
      <Field name="academic-year" label="Año escolar"><select id="academic-year" className={selectClass} value={activeYear ?? ''}
        onChange={(e) => { setYear(Number(e.target.value)); setNotice(''); }}>
        {!catalog.years.length && <option value="">Sin años configurados</option>}
        {catalog.years.map((y) => <option key={y.anio} value={y.anio}>{y.anio}{y.activo ? ' (activo)' : ''}</option>)}
      </select></Field>
      <Field name="academic-section" label="Grado y sección"><select id="academic-section" className={selectClass} value={section?.id ?? ''}
        onChange={(e) => { setSectionId(Number(e.target.value)); setNotice(''); }}>
        {!catalog.sections.length && <option value="">Sin secciones</option>}
        {catalog.sections.map((s) => <option key={s.id} value={s.id}>{sectionLabel(s)}{s.activo ? '' : ' (inactiva)'}</option>)}
      </select></Field>
    </div>}
    {tab === 'areas' && <div className="max-w-sm"><Field name="area-search" label="Buscar área">
      <Input id="area-search" placeholder="Nombre o código SIAGIE" value={search} onChange={(e) => setSearch(e.target.value)} />
    </Field></div>}
    {loading && <p role="status" className="text-sm text-muted-foreground">Cargando…</p>}
    {!loading && !error && catalog && (tab === 'areas' ?
      <Table>
        <TableHeader><TableRow>{['Código SIAGIE', 'Área', 'Nivel', 'Capacidades activas', 'Estado', 'Acción'].map((h) => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader>
        <TableBody>{areaRows.map((a) => <TableRow key={a.id}>
          <TableCell>{a.codigo_siagie}</TableCell><TableCell className="font-medium">{a.nombre}</TableCell><TableCell>{areaLevels[a.nivel]}</TableCell>
          <TableCell>{a.capacidades}</TableCell><TableCell><Badge variant={a.activo ? 'default' : 'secondary'}>{a.activo ? 'Activa' : 'Inactiva'}</Badge></TableCell>
          <TableCell><div className="flex flex-wrap gap-2">
            <Button variant="outline" size="sm" onClick={() => setCapabilityArea(a)}>Capacidades<span className="sr-only"> de {a.nombre}</span></Button>
            <Button variant="outline" size="sm" onClick={() => setEdit({ type: 'area', row: a })}>Editar área</Button>
          </div></TableCell>
        </TableRow>)}
        {!areaRows.length && <TableRow><TableCell colSpan={6}>No se encontraron áreas.</TableCell></TableRow>}</TableBody>
      </Table> : <>
        {section && !!section.activo && !available.length && <p className="text-sm text-muted-foreground">No hay más áreas activas disponibles para esta sección.</p>}
        {section && !section.activo && <p className="text-sm text-muted-foreground">La sección está inactiva. No admite nuevos cursos.</p>}
        <Table>
          <TableHeader><TableRow>{['Curso', 'Área curricular', 'Docente titular', 'Estado', 'Acciones'].map((h) => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader>
          <TableBody>{courses.map((c) => <TableRow key={c.id}>
            <TableCell className="font-medium">{c.nombre}<span className="block text-xs font-normal text-muted-foreground">
              {c.bloques.length ? `${c.bloques.length} ${c.bloques.length === 1 ? 'bloque' : 'bloques'} de horario` : 'Horario pendiente'}
            </span></TableCell>
            <TableCell>{c.area}<span className="block text-xs text-muted-foreground">{c.codigo_siagie}</span></TableCell>
            <TableCell>{c.profesor ?? 'Sin asignar'}{c.profesor && !c.profesor_disponible && <Badge variant="secondary" className="ml-2">No disponible</Badge>}</TableCell>
            <TableCell><Badge variant={c.activo ? 'default' : 'secondary'}>{c.activo ? 'Activo' : 'Inactivo'}</Badge></TableCell>
            <TableCell><Button variant="outline" size="sm" onClick={() => setEdit({ type: 'curso', row: c })}>Editar curso y docente</Button></TableCell>
          </TableRow>)}
          {!courses.length && <TableRow><TableCell colSpan={5}>No se encontraron cursos para esta sección y año.</TableCell></TableRow>}</TableBody>
        </Table>
      </>)}
    {edit && catalog && <AcademicDialog edit={edit} catalog={catalog} year={activeYear} section={section} available={available}
      close={() => setEdit(undefined)} saved={(text) => { setEdit(undefined); setNotice(text); setRevision((r) => r + 1); }} />}
    {capabilityArea && <CapabilitiesDialog area={capabilityArea} close={() => setCapabilityArea(undefined)}
      saved={() => setRevision((r) => r + 1)} />}
  </div>;
}

function CapabilitiesDialog({ area, close, saved }: { area: AcademicArea; close: () => void; saved: () => void }) {
  const [revision, setRevision] = useState(0);
  const [edit, setEdit] = useState<AcademicCapability | 'new'>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const result = useData<{ capacidades: AcademicCapability[] }>(`?area=${area.id}`, revision);
  const rows = result?.data?.capacidades ?? [];
  const row = edit === 'new' ? undefined : edit;
  const nextOrder = Array.from({ length: 255 }, (_, index) => index + 1).find((order) => !rows.some((item) => item.orden === order));

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = new FormData(event.currentTarget);
    setBusy(true);
    setError('');
    try {
      await request('', { action: 'capacidad', id_area: area.id, id: row?.id,
        codigo: fields.get('codigo'), nombre: fields.get('nombre'), orden: Number(fields.get('orden')), activo: fields.has('activo') });
      setEdit(undefined);
      setNotice('Capacidad guardada.');
      setRevision((r) => r + 1);
      saved();
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo guardar la capacidad.'); }
    finally { setBusy(false); }
  }

  return <Dialog open onOpenChange={(open) => { if (!open && !busy) close(); }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
      <DialogHeader><DialogTitle>Capacidades</DialogTitle>
        <DialogDescription>{area.nombre} · {area.codigo_siagie} · {areaLevels[area.nivel]}</DialogDescription>
      </DialogHeader>
      {edit ? <form onSubmit={submit} className="space-y-4">
        <h3 className="text-sm font-medium">{row ? 'Editar capacidad' : 'Nueva capacidad'}</h3>
        <fieldset disabled={busy} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <Field name="cap-code" label="Código"><Input id="cap-code" name="codigo" required maxLength={10}
              placeholder="C1" defaultValue={row?.codigo} readOnly={!!row?.en_uso} /></Field>
            <Field name="cap-order" label="Orden"><Input id="cap-order" name="orden" type="number" required min={1} max={255}
              defaultValue={row?.orden ?? nextOrder} /></Field>
          </div>
          <Field name="cap-name" label="Nombre de la capacidad"><Input id="cap-name" name="nombre" required maxLength={200}
            defaultValue={row?.nombre} readOnly={!!row?.en_uso} /></Field>
          {!!row?.en_uso && <p className="text-sm text-muted-foreground">Tiene calificaciones registradas. Solo se puede cambiar el orden y el estado.</p>}
          <Label className="flex items-center gap-2"><input name="activo" type="checkbox" defaultChecked={row ? !!row.activo : true} /> Capacidad activa</Label>
        </fieldset>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar capacidad'}</Button>
          <Button type="button" variant="outline" disabled={busy} onClick={() => { setEdit(undefined); setError(''); }}>Cancelar</Button>
        </div>
      </form> : <>
        {notice && <p role="status" className="text-sm">{notice}</p>}
        {!result && <p role="status" className="text-sm text-muted-foreground">Cargando…</p>}
        {result?.error && <div><p role="alert" className="mb-2 text-sm text-destructive">{result.error}</p>
          <Button variant="outline" size="sm" onClick={() => setRevision((r) => r + 1)}>Reintentar</Button>
        </div>}
        {result?.data && <>
          <div className="flex justify-end"><Button size="sm" disabled={nextOrder === undefined}
            onClick={() => { setNotice(''); setEdit('new'); }}><Plus className="mr-2 h-4 w-4" /> Nueva capacidad</Button></div>
          <ul className="divide-y rounded-md border">
            {rows.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 p-3">
              <div className="min-w-0 flex-1 basis-56 break-words">
                <p className="text-sm font-medium">{item.nombre}</p>
                <p className="text-xs text-muted-foreground">{item.codigo} · Orden {item.orden} · {item.activo ? 'Activa' : 'Inactiva'}</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => { setNotice(''); setEdit(item); }}>
                Editar<span className="sr-only"> {item.codigo}</span>
              </Button>
            </li>)}
            {!rows.length && <li className="p-3 text-sm text-muted-foreground">No hay capacidades registradas.</li>}
          </ul>
        </>}
      </>}
    </DialogContent>
  </Dialog>;
}

function AcademicDialog({ edit, catalog, section, year, available, close, saved }: {
  edit: Editor; catalog: AcademicCatalog; section?: AcademicSection; year?: number; available: AcademicArea[];
  close: () => void; saved: (text: string) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const area = edit.type === 'area' ? edit.row : undefined;
  const course = edit.type === 'curso' ? edit.row : undefined;
  const [courseName, setCourseName] = useState(course?.nombre ?? '');
  const [selectedAreaId, setSelectedAreaId] = useState(course?.id_area);
  const [blocks, setBlocks] = useState(() => (course?.bloques ?? []).map((block, key) => ({ ...block, key })));
  const nextBlockKey = useRef(blocks.length);
  const selectedArea = catalog.areas.find((a) => a.id === selectedAreaId);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    const body = edit.type === 'area' ? {
      ...fields, action: 'area', id: area?.id, activo: fields.activo === 'on', orden_display: Number(fields.orden_display),
    } : {
      ...fields, action: course ? 'editar_curso' : 'curso', id: course?.id,
      id_area: Number(fields.id_area), anio: year, id_grado_seccion: section?.id,
      id_profesor: fields.id_profesor ? Number(fields.id_profesor) : null, activo: fields.activo === 'on',
      bloques: blocks.map(({ dia, hora_inicio, hora_fin }) => ({ dia, hora_inicio, hora_fin })),
    };
    setBusy(true);
    setError('');
    try {
      await request('', body);
      saved(edit.type === 'area' ? 'Área curricular guardada.' : 'Curso guardado.');
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo guardar.'); }
    finally { setBusy(false); }
  }
  return <Dialog open onOpenChange={(open) => { if (!open && !busy) close(); }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
      <DialogHeader><DialogTitle>{edit.type === 'area' ? (area ? 'Editar área' : 'Nueva área') : (course ? 'Editar curso y docente' : 'Nuevo curso')}</DialogTitle>
        <DialogDescription>{edit.type === 'curso' && section ? sectionLabel(section) + ' · ' + year : 'Catálogo curricular SIAGIE'}</DialogDescription>
      </DialogHeader>
      <form onSubmit={submit} className="space-y-4">
        <fieldset disabled={busy} className="space-y-4">
          {edit.type === 'area' ? <>
            <Field name="area-code" label="Código SIAGIE"><Input id="area-code" name="codigo_siagie" required maxLength={10}
              readOnly={!!area?.en_uso} defaultValue={area?.codigo_siagie ?? ''} /></Field>
            <Field name="area-name" label="Nombre del área"><Input id="area-name" name="nombre" required maxLength={150} defaultValue={area?.nombre ?? ''} /></Field>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field name="area-level" label="Nivel"><select id="area-level" name="nivel" className={selectClass} disabled={!!area?.en_uso} defaultValue={area?.nivel ?? 'ambos'}>
                {Object.entries(areaLevels).map(([key, label]) => <option key={key} value={key} disabled={!area && key === 'inicial'}>{label}</option>)}
              </select>{!!area?.en_uso && <input type="hidden" name="nivel" value={area.nivel} />}</Field>
              <Field name="area-order" label="Orden"><Input id="area-order" name="orden_display" type="number" min={0} max={255} step={1} required defaultValue={area?.orden_display ?? 0} /></Field>
            </div>
            <Label className="flex items-center gap-2"><input name="activo" type="checkbox" defaultChecked={area ? !!area.activo : true} /> Área activa</Label>
          </> : <>
            {course ? <p className="text-sm font-medium">{course.area} · {course.codigo_siagie}</p> :
              <Field name="course-area" label="Área curricular"><select id="course-area" name="id_area" className={selectClass} defaultValue="" required
                onChange={(e) => { const selected = available.find((a) => a.id === Number(e.target.value));
                  setSelectedAreaId(selected?.id); setCourseName(selected?.nombre ?? ''); }}>
                <option value="">Seleccione un área</option>
                {available.map((a) => <option key={a.id} value={a.id}>{a.nombre} · {a.codigo_siagie}</option>)}
              </select></Field>}
            {selectedArea && <p className="text-sm text-muted-foreground">Capacidades activas del área: {selectedArea.capacidades}</p>}
            <Field name="course-name" label="Nombre del curso"><Input id="course-name" name="nombre" required maxLength={150}
              value={courseName} onChange={(e) => setCourseName(e.target.value)} /></Field>
            <Field name="course-teacher" label="Docente titular"><select id="course-teacher" name="id_profesor" className={selectClass} defaultValue={course?.id_profesor ?? ''}>
              <option value="">Sin asignar</option>
              {!!course?.id_profesor && !catalog.teachers.some((t) => t.id === course.id_profesor) &&
                <option value={course.id_profesor}>{course.profesor ?? 'Docente anterior'} (no disponible)</option>}
              {catalog.teachers.map((t) => <option key={t.id} value={t.id}>{t.nombre}{t.especialidad ? ' · ' + t.especialidad : ''}</option>)}
            </select></Field>
            <Field name="course-description" label="Descripción (opcional)"><Textarea id="course-description" name="descripcion" maxLength={2000} defaultValue={course?.descripcion ?? ''} /></Field>
            {course && <Label className="flex items-center gap-2"><input name="activo" type="checkbox" defaultChecked={!!course.activo} /> Curso activo</Label>}
            <fieldset className="space-y-3 border-t pt-2">
              <legend className="pr-2 text-sm font-medium">Horario semanal</legend>
              {blocks.map((block, index) => {
                const prefix = `schedule-block-${block.key}`;
                const update = (changes: Partial<typeof block>) => setBlocks((current) =>
                  current.map((item) => item.key === block.key ? { ...item, ...changes } : item));
                return <div key={block.key} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] items-end gap-2 border-b pb-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
                  <div className="col-span-3 sm:col-span-1"><Field name={`${prefix}-day`} label="Día">
                    <select id={`${prefix}-day`} className={selectClass} value={block.dia}
                      onChange={(event) => update({ dia: Number(event.target.value) })}>
                      {weekdays.map((day, i) => <option key={day} value={i + 1}>{day}</option>)}
                    </select>
                  </Field></div>
                  <Field name={`${prefix}-start`} label="Inicio">
                    <Input id={`${prefix}-start`} type="time" step={60} required value={block.hora_inicio}
                      onChange={(event) => update({ hora_inicio: event.target.value })} />
                  </Field>
                  <Field name={`${prefix}-end`} label="Fin">
                    <Input id={`${prefix}-end`} type="time" step={60} required value={block.hora_fin}
                      onChange={(event) => update({ hora_fin: event.target.value })} />
                  </Field>
                  <Button type="button" variant="ghost" size="icon" aria-label={`Quitar bloque ${index + 1}`} title="Quitar bloque"
                    onClick={() => setBlocks((current) => current.filter((item) => item.key !== block.key))}>
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </Button>
                </div>;
              })}
              {!blocks.length && <p className="text-sm text-muted-foreground">Sin bloques registrados.</p>}
              <Button type="button" variant="outline" size="sm" disabled={blocks.length >= scheduleBlockLimit} onClick={() => {
                const key = nextBlockKey.current++;
                setBlocks((current) => [...current, { key, dia: 1, hora_inicio: '', hora_fin: '' }]);
              }}><Plus className="mr-2 h-4 w-4" aria-hidden="true" /> Agregar bloque</Button>
            </fieldset>
          </>}
        </fieldset>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" disabled={busy}>{busy ? 'Guardando…' : 'Guardar'}</Button>
      </form>
    </DialogContent>
  </Dialog>;
}
