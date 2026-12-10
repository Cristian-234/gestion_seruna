'use client';

import { useConfirmation } from '@/components/common/ConfirmationProvider';

import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { FolderOpen, Plus } from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { documentLabels, maxFileSize, permissions, relationships, type DocumentRow, type ProfileRow, type RelationshipRow } from '@/lib/school-records';

const endpoint = '/api/admin/school-records';
const selectClass = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';
type Role = ProfileRow['rol'];

async function api<T>(query: string, method = 'GET', body?: object): Promise<T> {
  const response = await fetch(endpoint + '?' + query, {
    method, headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined, cache: 'no-store',
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'No se pudo completar la operación.');
  return data as T;
}

function useData<T>(query: string, revision: number) {
  const [result, setResult] = useState<{ key: string; data?: T; error?: string }>();
  const key = query + '#' + revision;
  useEffect(() => {
    let valid = true;
    api<T>(query).then((data) => { if (valid) setResult({ key, data }); })
      .catch((error: Error) => { if (valid) setResult({ key, error: error.message }); });
    return () => { valid = false; };
  }, [key, query]);
  return result?.key === key ? result : undefined;
}

function useAction() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError('');
    try { await work(); }
    catch (err) { setError(err instanceof Error ? err.message : 'No se pudo completar la operación.'); }
    finally { setBusy(false); }
  }
  return { busy, error, run };
}

function Status({ error, loading }: { error?: string; loading?: boolean }) {
  return error ? <p role="alert" className="text-sm text-destructive">{error}</p>
    : loading ? <p role="status" className="text-sm text-muted-foreground">Cargando…</p> : null;
}

function Field({ name, label, children }: { name: string; label: string; children: ReactNode }) {
  return <div className="space-y-1"><Label htmlFor={name}>{label}</Label>{children}</div>;
}

function fullName(p: ProfileRow) {
  return [p.nombre, p.apellido_paterno, p.apellido_materno].filter(Boolean).join(' ');
}

export default function SchoolRecordsPage() {
  const [role, setRole] = useState<Role>('estudiante');
  const [search, setSearch] = useState('');
  const [revision, setRevision] = useState(0);
  const [selected, setSelected] = useState<number>();
  const [editing, setEditing] = useState<ProfileRow | 'new'>();
  const [notice, setNotice] = useState('');
  const result = useData<ProfileRow[]>('rol=' + role, revision);
  const current = result?.data?.find((row) => row.id === selected);
  const query = search.trim().toLocaleLowerCase();
  const rows = result?.data?.filter((row) => (fullName(row) + ' ' + row.dni + ' ' +
    (row.rol === 'estudiante' ? row.codigo_siagie ?? '' : '')).toLocaleLowerCase().includes(query));

  function switchRole(value: Role, id?: number) {
    setRole(value);
    setSelected(id);
    setSearch('');
    setNotice('');
  }
  return <div className="space-y-5">
    <PageTitle title="Fichas escolares" icon={FolderOpen}>
      <Button onClick={() => setEditing('new')}><Plus className="mr-2 h-4 w-4" />{role === 'estudiante' ? 'Nuevo estudiante' : 'Nuevo apoderado'}</Button>
    </PageTitle>
    <Tabs value={role} onValueChange={(value) => switchRole(value as Role)}>
      <TabsList><TabsTrigger value="estudiante">Estudiantes</TabsTrigger><TabsTrigger value="apoderado">Apoderados</TabsTrigger></TabsList>
    </Tabs>
    {notice && <p role="status" className="text-sm">{notice}</p>}
    <Status error={result?.error} loading={!result} />
    {result?.error && <Button variant="outline" onClick={() => setRevision((v) => v + 1)}>Reintentar</Button>}
    {current ? <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
        <div><h2 className="text-xl font-semibold break-words">{fullName(current)}</h2><p className="text-sm text-muted-foreground">DNI: {current.dni}</p></div>
        <div className="flex flex-wrap gap-2"><Button variant="outline" onClick={() => setSelected(undefined)}>Volver al directorio</Button>
          <Button onClick={() => setEditing(current)}>Editar ficha</Button></div>
      </div>
      <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-3">
        {[['Correo de acceso', current.email], ['Dirección', current.direccion],
          ...(current.rol === 'estudiante' ? [['Código SIAGIE', current.codigo_siagie], ['Nacimiento', current.fecha_nacimiento],
            ['Género', current.genero], ['Teléfono', current.telefono]] :
            [['Celular', current.telefono_celular], ['Teléfono fijo', current.telefono_fijo], ['Correo de contacto', current.email_contacto], ['Ocupación', current.ocupacion]])]
          .map(([label, value]) => <div key={label} className="break-words"><dt className="text-muted-foreground">{label}</dt><dd>{value || 'Sin registrar'}</dd></div>)}
      </dl>
      <Links key={current.rol + current.id} current={current} onOpen={switchRole} />
      {current.rol === 'estudiante' && <Documents key={current.id} id={current.id} />}
    </div> : rows && <div className="space-y-3">
      <div className="max-w-sm"><Field name="search-record" label="Buscar ficha">
        <Input id="search-record" placeholder="Nombre o DNI" value={search} onChange={(event) => setSearch(event.target.value)} />
      </Field></div>
      <Table><TableHeader><TableRow><TableHead>Nombre</TableHead><TableHead>DNI</TableHead><TableHead>Cuenta</TableHead><TableHead>Acciones</TableHead></TableRow></TableHeader>
        <TableBody>{rows.map((row) => <TableRow key={row.id}>
          <TableCell>{fullName(row)}</TableCell><TableCell>{row.dni}</TableCell>
          <TableCell><Badge variant={row.activo ? 'default' : 'secondary'}>{row.activo ? 'Activa' : 'Inactiva'}</Badge></TableCell>
          <TableCell><Button variant="outline" size="sm" onClick={() => setSelected(row.id)}>Abrir ficha</Button></TableCell>
        </TableRow>)}{!rows.length && <TableRow><TableCell colSpan={4}>No se encontraron fichas.</TableCell></TableRow>}</TableBody>
      </Table>
    </div>}
    {editing && <Modal title={editing === 'new' ? 'Nueva ficha' : 'Editar ficha'} close={() => setEditing(undefined)}>
      <ProfileForm role={editing === 'new' ? role : editing.rol} row={editing === 'new' ? undefined : editing} saved={(id) => {
        setEditing(undefined); setSelected(id); setRevision((v) => v + 1); setNotice('Ficha guardada.');
      }} />
    </Modal>}
  </div>;
}

function Modal({ title, close, children }: { title: string; close: () => void; children: ReactNode }) {
  return <Dialog open onOpenChange={(open) => { if (!open) close(); }}>
    <DialogContent className="max-h-[88dvh] overflow-y-auto sm:max-w-xl">
      <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>Secretaría escolar</DialogDescription></DialogHeader>
      {children}
    </DialogContent>
  </Dialog>;
}

function ProfileForm({ role, row, saved }: { role: Role; row?: ProfileRow; saved: (id: number) => void }) {
  const action = useAction();
  function input(name: string, label: string, value?: string | null, type = 'text', required = false, maxLength?: number) {
    return <Field name={name} label={label}><Input id={name} name={name} defaultValue={value ?? ''} type={type} required={required} maxLength={maxLength}
      minLength={type === 'password' ? 8 : undefined} autoComplete={type === 'password' ? 'new-password' : undefined} /></Field>;
  }
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    await action.run(async () => {
      const result = await api<{ id: number }>(row ? 'id=' + row.id : '', row ? 'PUT' : 'POST', { ...fields, rol: role });
      saved(result.id);
    });
  }
  const student = row?.rol === 'estudiante' ? row : undefined;
  const guardian = row?.rol === 'apoderado' ? row : undefined;
  return <form onSubmit={submit} className="space-y-4">
    <fieldset className="grid gap-3 sm:grid-cols-2" disabled={action.busy}>
      {input('dni', 'DNI', row?.dni, 'text', true, 20)}
      {input('nombre', 'Nombres', row?.nombre, 'text', true, 100)}
      {input('apellido_paterno', 'Apellido paterno', row?.apellido_paterno, 'text', true, 100)}
      {input('apellido_materno', 'Apellido materno', row?.apellido_materno, 'text', false, 100)}
      {input('email', 'Correo de acceso', row?.email, 'email', true, 150)}
      {!row && input('password', 'Contraseña inicial', '', 'password', true, 72)}
      {input('direccion', 'Dirección', row?.direccion, 'text', false, 300)}
      {role === 'estudiante' ? <>
        {input('codigo_siagie', 'Código SIAGIE', student?.codigo_siagie, 'text', false, 20)}
        {input('fecha_nacimiento', 'Fecha de nacimiento', student?.fecha_nacimiento, 'date', true)}
        <Field name="genero" label="Género"><select id="genero" name="genero" className={selectClass} defaultValue={student?.genero ?? ''} required>
          <option value="">Seleccionar</option><option value="M">Masculino</option><option value="F">Femenino</option><option value="Otro">Otro</option>
        </select></Field>
        {input('telefono', 'Teléfono', student?.telefono, 'tel', false, 20)}
        {input('foto_url', 'URL HTTPS de foto', student?.foto_url, 'url', false, 500)}
      </> : <>
        {input('telefono_celular', 'Celular', guardian?.telefono_celular, 'tel', false, 20)}
        {input('telefono_fijo', 'Teléfono fijo', guardian?.telefono_fijo, 'tel', false, 20)}
        {input('email_contacto', 'Correo de contacto', guardian?.email_contacto, 'email', false, 150)}
        {input('ocupacion', 'Ocupación', guardian?.ocupacion, 'text', false, 150)}
      </>}
    </fieldset>
    <Status error={action.error} /><Button type="submit" disabled={action.busy}>Guardar ficha</Button>
  </form>;
}

function Links({ current, onOpen }: { current: ProfileRow; onOpen: (role: Role, id: number) => void }) {
  const confirmAction = useConfirmation();
  const student = current.rol === 'estudiante';
  const [revision, setRevision] = useState(0);
  const links = useData<RelationshipRow[]>(`recurso=vinculos&rol=${current.rol}&id=${current.id}`, revision);
  const [edit, setEdit] = useState<RelationshipRow | 'new'>();
  const guardians = useData<ProfileRow[]>('rol=apoderado', revision);
  const action = useAction();
  function refresh() { setEdit(undefined); setRevision((v) => v + 1); }
  return <section className="space-y-3 border-t pt-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">{student ? 'Apoderados vinculados' : 'Estudiantes vinculados'}</h2>
      {student && <Button variant="outline" disabled={!current.activo} onClick={() => setEdit('new')}>Vincular apoderado</Button>}</div>
    <Status error={links?.error || action.error} loading={!links} />
    {links?.data?.length === 0 && <p className="text-sm text-muted-foreground">No hay vínculos registrados.</p>}
    <ul className="divide-y">{links?.data?.map((link) => <li key={link.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div><p className="font-medium">{link.nombre} <span className="text-xs text-muted-foreground">· {link.dni}</span></p>
        <p className="text-sm text-muted-foreground">{link.parentesco} · {link.activo ? (link.cuenta_activa ? 'Vínculo activo' : 'Cuenta inactiva') : 'Vínculo revocado'}</p>
        {!!link.activo && <p className="text-xs text-muted-foreground">{Object.entries(permissions).filter(([k]) => link[k as keyof typeof permissions]).map(([, label]) => label).join(', ') || 'Sin permisos concedidos'}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="ghost" onClick={() => onOpen(student ? 'apoderado' : 'estudiante', student ? link.id_apoderado : link.id_estudiante)}>Abrir ficha</Button>
        {student && <Button size="sm" variant="outline" disabled={!link.cuenta_activa || !current.activo} onClick={() => setEdit(link)}>{link.activo ? 'Permisos' : 'Reactivar'}</Button>}
        {student && !!link.activo && <Button size="sm" variant="ghost" disabled={action.busy} onClick={async () => {
          if (await confirmAction({ title: 'Revocar vínculo', description: `${link.nombre} perderá los accesos de este vínculo. Podrás reactivarlo después.`,
            confirmText: 'Revocar vínculo', variant: 'destructive' })) await action.run(async () => {
            await api('recurso=vinculos&id=' + link.id, 'DELETE'); refresh();
          });
        }}>Revocar</Button>}
      </div>
    </li>)}</ul>
    {edit && <Modal title={edit === 'new' ? 'Vincular apoderado' : 'Permisos del vínculo'} close={() => setEdit(undefined)}>
      <LinkForm id={current.id} row={edit === 'new' ? undefined : edit}
        guardians={guardians?.data?.filter((p) => p.activo && !links?.data?.some((r) => r.id_apoderado === p.id))}
        loading={!guardians} loadError={guardians?.error} saved={refresh} />
    </Modal>}
  </section>;
}

function LinkForm({ id, row, guardians, loading, loadError, saved }: {
  id: number; row?: RelationshipRow; guardians?: ProfileRow[]; loading: boolean; loadError?: string; saved: () => void;
}) {
  const action = useAction();
  return <form className="space-y-4" onSubmit={(event) => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void action.run(async () => {
      await api('recurso=vinculos', 'PUT', { id_estudiante: id, id_apoderado: row?.id_apoderado ?? Number(data.get('guardian')),
        parentesco: data.get('relationship'), ...Object.fromEntries(Object.keys(permissions).map((name) => [name, data.has(name)])) });
      saved();
    });
  }}>
    {row ? <p className="text-sm font-medium">{row.nombre}</p> : <Field name="guardian" label="Apoderado">
      <select id="guardian" name="guardian" className={selectClass} defaultValue="" required><option value="">Seleccionar</option>
        {guardians?.map((p) => <option key={p.id} value={p.id}>{fullName(p)} · {p.dni}</option>)}
      </select><Status loading={loading} error={loadError} />
      {guardians?.length === 0 && <p className="text-sm text-muted-foreground">No hay apoderados activos sin vincular.</p>}
    </Field>}
    <Field name="relationship" label="Parentesco"><select id="relationship" name="relationship" className={selectClass} defaultValue={row?.parentesco ?? 'tutor'}>
      {relationships.map((value) => <option key={value}>{value}</option>)}
    </select></Field>
    <fieldset className="grid gap-2 sm:grid-cols-2"><legend className="mb-2 text-sm font-medium">Visibilidad y representación</legend>
      {Object.entries(permissions).map(([name, label]) => <Label key={name} className="flex items-center gap-2">
        <input type="checkbox" name={name} defaultChecked={!!row?.[name as keyof typeof permissions]} />{label}
      </Label>)}
    </fieldset>
    <Status error={action.error} /><Button type="submit" disabled={action.busy || (!row && !guardians?.length)}>Guardar vínculo</Button>
  </form>;
}

function Documents({ id }: { id: number }) {
  const confirmAction = useConfirmation();
  const base = 'recurso=documentos&estudiante=' + id;
  const [revision, setRevision] = useState(0);
  const result = useData<DocumentRow[]>(base, revision);
  const [edit, setEdit] = useState<DocumentRow | 'new'>();
  const action = useAction();
  function refresh() { setEdit(undefined); setRevision((v) => v + 1); }
  return <section className="space-y-3 border-t pt-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-semibold">Expediente digital</h2>
      <Button variant="outline" onClick={() => setEdit('new')}>Subir documento</Button></div>
    <Status loading={!result} error={result?.error || action.error} />
    {result?.data?.length === 0 && <p className="text-sm text-muted-foreground">No hay documentos registrados.</p>}
    <ul className="divide-y">{result?.data?.map((record) => <li key={record.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
      <div className="min-w-0"><p className="font-medium break-words">{record.nombre_archivo}</p>
        <p className="text-sm text-muted-foreground">{documentLabels[record.tipo]} · {record.fecha}{record.anio_escolar ? ' · Año ' + record.anio_escolar : ''}{record.autor ? ' · ' + record.autor : ''}</p>
        {record.observacion && <p className="text-sm break-words">{record.observacion}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button size="sm" variant="outline" asChild><a href={endpoint + '?' + base + '&id=' + record.id} target="_blank" rel="noreferrer">Descargar</a></Button>
        <Button size="sm" variant="ghost" onClick={() => setEdit(record)}>Editar datos</Button>
        <Button size="sm" variant="ghost" disabled={action.busy} onClick={async () => {
          if (await confirmAction({ title: 'Eliminar documento', description: 'El archivo se eliminará del expediente y del almacenamiento.',
            confirmText: 'Eliminar documento', variant: 'destructive' })) await action.run(async () => {
            await api(base + '&id=' + record.id, 'DELETE'); refresh();
          });
        }}>Eliminar</Button>
      </div>
    </li>)}</ul>
    {edit && <Modal title={edit === 'new' ? 'Subir documento' : 'Editar documento'} close={() => setEdit(undefined)}>
      <DocumentForm base={base} row={edit === 'new' ? undefined : edit} saved={refresh} />
    </Modal>}
  </section>;
}

function DocumentForm({ base, row, saved }: { base: string; row?: DocumentRow; saved: () => void }) {
  const action = useAction();
  return <form className="space-y-4" onSubmit={(event) => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    void action.run(async () => {
      const file = values.get('file');
      let archivo: string | undefined;
      if (!row) {
        if (!(file instanceof File) || !file.size || file.size > maxFileSize) throw new Error('Seleccione un archivo de hasta 4 MB.');
        archivo = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
          reader.onload = () => resolve(String(reader.result).split(',')[1]);
          reader.readAsDataURL(file);
        });
      }
      await api(row ? base + '&id=' + row.id : base, row ? 'PATCH' : 'POST', {
        archivo, tipo: values.get('tipo'), nombre_archivo: row ? values.get('nombre') : (file as File).name,
        anio_escolar: values.get('year') ? Number(values.get('year')) : undefined, observacion: values.get('observacion'),
      });
      saved();
    });
  }}>
    <Field name="tipo" label="Tipo de documento"><select id="tipo" name="tipo" className={selectClass} defaultValue={row?.tipo ?? 'dni'}>
      {Object.entries(documentLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
    </select></Field>
    {row ? <Field name="nombre" label="Nombre del archivo"><Input name="nombre" id="nombre" maxLength={200} defaultValue={row.nombre_archivo} required /></Field>
      : <Field name="file" label="Archivo (PDF, JPEG o PNG; hasta 4 MB)"><Input id="file" name="file" type="file" accept=".pdf,.jpg,.jpeg,.png" required /></Field>}
    <Field name="year" label="Año escolar (opcional)"><Input id="year" name="year" type="number" min={1901} max={2155} defaultValue={row?.anio_escolar ?? ''} /></Field>
    <Field name="observacion" label="Observación (opcional)"><Textarea id="observacion" name="observacion" maxLength={300} defaultValue={row?.observacion ?? ''} /></Field>
    <Status error={action.error} /><Button type="submit" disabled={action.busy}>{row ? 'Guardar cambios' : 'Subir documento'}</Button>
  </form>;
}
