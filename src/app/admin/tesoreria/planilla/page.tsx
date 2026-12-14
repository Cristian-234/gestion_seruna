'use client';

import Link from 'next/link';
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
import { contractLabels, hourLabels, paymentMethods, type PayrollContract, type PayrollData, type PayrollHours } from '@/lib/teacher-payroll';
import { money } from '@/lib/treasury';

const endpoint = '/api/planilla-docente';
const selectClass = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';
const months = Array.from({ length: 12 }, (_, i) =>
  new Intl.DateTimeFormat('es-PE', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2020, i, 1))));
type Operation = { action: 'contrato'; row?: PayrollContract } |
  { action: 'horas' | 'revisar' | 'pagar' | 'detalle'; row: PayrollContract; batch?: PayrollHours };

const displayDate = (date: string) => date.split('-').reverse().join('/');
function workPeriod(batch: PayrollHours | undefined) {
  if (!batch?.desde || !batch.hasta) return 'Mensual';
  return displayDate(batch.desde) + (batch.hasta === batch.desde ? '' : ' al ' + displayDate(batch.hasta));
}
const totalHours = (batches: PayrollHours[]) => batches.reduce((sum, batch) => sum + Math.round(Number(batch.horas) * 10), 0) / 10;
const totalAmount = <T,>(records: T[], field: (record: T) => string) =>
  records.reduce((sum, record) => sum + Math.round(Number(field(record)) * 100), 0) / 100;

async function request<T>(url: string, body?: object): Promise<T> {
  const response = await fetch(url, { cache: 'no-store',
    ...(body ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) } : {}) });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'No se pudo completar la operación.');
  return data;
}

function Field({ name, label, children }: { name: string; label: string; children: ReactNode }) {
  return <div className="space-y-1"><Label htmlFor={name}>{label}</Label>{children}</div>;
}

export default function TeacherPayrollPage() {
  const [year, setYear] = useState<number>();
  const [month, setMonth] = useState<number>();
  const [data, setData] = useState<PayrollData>();
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [search, setSearch] = useState('');
  const [operation, setOperation] = useState<Operation>();
  const activeYear = year ?? data?.years[0]?.anio;
  const activeMonth = month ?? Number(data?.today.slice(5, 7) || '1');
  useEffect(() => {
    let alive = true;
    setLoading(true);
    setError('');
    const query = new URLSearchParams();
    if (year) query.set('anio', String(year));
    if (month) query.set('mes', String(month));
    request<PayrollData>(endpoint + '?' + query.toString()).then((value) => { if (alive) setData(value); })
      .catch((err: Error) => { if (alive) setError(err.message); })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [year, month, revision]);

  const rows = data?.contracts.filter((row) => (row.nombre + ' ' + row.dni).toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())) ?? [];
  const payments = rows.flatMap(row => row.pagos);
  const total = totalAmount(payments, payment => payment.neto);
  return <div className="space-y-5">
    <PageTitle title="Planilla docente" icon={ClipboardList}>
      <Button asChild variant="outline"><Link href="/admin/tesoreria">Volver a Tesorería</Link></Button>
      <Button disabled={loading || !activeYear || !data?.teachers.length} onClick={() => setOperation({ action: 'contrato' })}>
        <Plus className="mr-2 h-4 w-4" /> Nuevo contrato
      </Button>
    </PageTitle>
    <div className="grid gap-3 sm:grid-cols-[10rem_10rem_minmax(0,20rem)]">
      <Field name="payroll-year" label="Año escolar">
        <select id="payroll-year" className={selectClass} value={activeYear ?? ''} disabled={loading}
          onChange={(event) => { setYear(Number(event.target.value)); setNotice(''); }}>
          {!data?.years.length && <option value="">Sin años</option>}
          {data?.years.map((y) => <option key={y.anio} value={y.anio}>{y.anio}{y.activo ? ' (activo)' : ''}</option>)}
        </select>
      </Field>
      <Field name="payroll-month" label="Mes">
        <select id="payroll-month" className={selectClass} value={activeMonth} disabled={loading}
          onChange={(event) => { setMonth(Number(event.target.value)); setNotice(''); }}>
          {months.map((label, i) => <option key={label} value={i + 1}>{label}</option>)}
        </select>
      </Field>
      <Field name="payroll-search" label="Docente"><Input id="payroll-search" placeholder="Nombre o DNI" value={search} onChange={(e) => setSearch(e.target.value)} /></Field>
    </div>
    {notice && <p role="status" className="text-sm">{notice}</p>}
    {error && <p role="alert" className="text-sm text-destructive">{error} <Button variant="outline" size="sm" onClick={() => setRevision((v) => v + 1)}>Reintentar</Button></p>}
    {loading && <p role="status" className="text-sm text-muted-foreground">Cargando planilla…</p>}
    {!loading && !error && data && <>
      {!data.teachers.length && <p className="text-sm">No hay docentes activos. <Link className="underline" href="/admin/users">Ir a Usuarios</Link></p>}
      <div className="flex flex-wrap gap-4 border-b pb-3 text-sm">
        <span>Contratos: <strong>{rows.length}</strong></span><span>Pagos: <strong>{payments.length}</strong></span>
        <span>Abonado por este período: <strong>{money(total)}</strong></span>
      </div>
      <Table>
        <TableHeader><TableRow>{['Docente', 'Contrato', 'Horas del mes', 'Base pendiente', 'Pagos', 'Acciones'].map((h) => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader>
        <TableBody>{rows.map((row) => {
          const canAct = !!row.mes_habilitado && !row.id_pago;
          const hourly = row.tipo_contrato === 'por_horas';
          const batches = row.tramos.filter(batch => batch.estado === 'aprobado');
          const paidBatches = batches.filter(batch => batch.id_pago);
          const outstanding = batches.filter(batch => !batch.id_pago);
          const legacy = row.tramos.some(batch => !batch.desde);
          const net = totalAmount(row.pagos, payment => payment.neto);
          return <TableRow key={row.id}>
            <TableCell className="font-medium">{row.nombre}<span className="block text-xs text-muted-foreground">{row.dni}</span></TableCell>
            <TableCell>{contractLabels[row.tipo_contrato]}
              <span className="block text-xs text-muted-foreground">{row.activo ? (row.mes_habilitado ? 'Vigente para el mes' : 'Fuera del período') : 'Inactivo'}</span>
            </TableCell>
            <TableCell>{!hourly ? 'No aplica' : !row.tramos.length ? 'Sin registrar' : <>
              <span>{totalHours(batches)} h aprobadas</span>
              <span className="block text-xs text-muted-foreground">{totalHours(paidBatches)} h pagadas · {totalHours(outstanding)} h por pagar</span>
              {row.tramos.some(batch => batch.estado === 'enviado') && <span className="block text-xs text-muted-foreground">Horas por revisar</span>}
            </>}</TableCell>
            <TableCell>{hourly ? money(totalAmount(outstanding, batch => batch.base)) : row.id_pago ? money(0) : money(row.base ?? 0)}</TableCell>
            <TableCell>{row.pagos.length ? <><Badge variant="default">{money(net)}</Badge>
              <span className="block text-xs text-muted-foreground">{row.pagos.length} {row.pagos.length === 1 ? 'pago' : 'pagos'}</span></> : 'Sin pago'}</TableCell>
            <TableCell><div className="flex flex-wrap gap-1">
              {hourly && row.con_movimientos ? <Button variant="outline" size="sm" onClick={() => setOperation({ action: 'detalle', row })}>Horas y pagos</Button> :
                <Button variant="ghost" size="sm" onClick={() => setOperation(row.con_movimientos ? { action: 'detalle', row } : { action: 'contrato', row })}>
                  {row.con_movimientos ? 'Ver detalle' : 'Editar contrato'}
                </Button>}
              {canAct && hourly && !legacy &&
                <Button variant="outline" size="sm" onClick={() => setOperation({ action: 'horas', row })}>Registrar horas</Button>}
              {canAct && !hourly &&
                <Button size="sm" onClick={() => setOperation({ action: 'pagar', row })}>Registrar pago</Button>}
            </div></TableCell>
          </TableRow>;
        })}
        {!rows.length && <TableRow><TableCell colSpan={6}>No se encontraron contratos para ese año.</TableCell></TableRow>}</TableBody>
      </Table>
    </>}
    {operation && data && activeYear && <PayrollDialog
      key={`${operation.action}:${operation.row?.id ?? 'nuevo'}:${'batch' in operation ? operation.batch?.id ?? '' : ''}`}
      operation={operation} data={data} year={activeYear} month={activeMonth}
      open={setOperation} close={() => setOperation(undefined)} saved={(text) => { setOperation(undefined); setNotice(text); setRevision((v) => v + 1); }} />}
  </div>;
}

function PayrollDialog({ operation, data, year, month, open, close, saved }: {
  operation: Operation; data: PayrollData; year: number; month: number; open: (operation: Operation) => void;
  close: () => void; saved: (text: string) => void;
}) {
  const row = operation.row;
  const batch = 'batch' in operation ? operation.batch : undefined;
  const [kind, setKind] = useState<PayrollContract['tipo_contrato']>(row?.tipo_contrato ?? 'sueldo_fijo');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [deductions, setDeductions] = useState('0.00');
  const [bonuses, setBonuses] = useState('0.00');
  const available = data.teachers.filter((t) => !data.contracts.some((c) => c.id_profesor === t.id));
  const periodStart = `${year}-${String(month).padStart(2, '0')}-01`;
  const periodEnd = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
  const partial = row?.tipo_contrato === 'sueldo_fijo' && (row.fecha_inicio > periodStart || (!!row.fecha_fin && row.fecha_fin < periodEnd));
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    let body: object;
    const { action } = operation;
    if (action === 'contrato') body = {
      ...fields, action, id: row?.id, id_profesor: row?.id_profesor ?? Number(fields.id_profesor), anio: year, tipo: kind,
      activo: fields.activo === 'on', fecha_fin: fields.fecha_fin || undefined, horas_max_mes: fields.horas_max_mes || undefined,
    };
    else if (action === 'detalle') return;
    else if (action === 'horas') body = { ...fields, action, id: row!.id, mes: month, id_horas: batch?.id,
      desde: fields.desde || undefined, hasta: fields.hasta || fields.desde || undefined, enviar: fields.enviar === 'on' };
    else if (action === 'revisar') body = { ...fields, action, id: row!.id, mes: month, id_horas: batch?.id, aprobar: fields.decision === 'aprobar' };
    else body = { ...fields, action, id: row!.id, mes: month, id_horas: batch?.id, confirmar_mes_parcial: fields.confirmar_mes_parcial === 'on' };
    setBusy(true);
    setError('');
    try {
      await request(endpoint, body);
      saved({ contrato: 'Contrato guardado.', horas: 'Horas guardadas.', revisar: 'Revisión registrada.', pagar: 'Pago registrado.' }[action]);
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo guardar.'); }
    finally { setBusy(false); }
  }
  const title = { contrato: row ? 'Editar contrato' : 'Nuevo contrato', horas: 'Registrar horas', revisar: 'Revisar horas',
    pagar: 'Registrar pago', detalle: 'Detalle de planilla' }[operation.action];
  const earliest = row && row.fecha_inicio > periodStart ? row.fecha_inicio : periodStart;
  const lastWorkedDay = [periodEnd, row?.fecha_fin ?? periodEnd, data.today].sort()[0];
  const base = batch?.base ?? row?.base ?? '0';
  return <Dialog open onOpenChange={(open) => { if (!open && !busy) close(); }}>
    <DialogContent className={`max-h-[90dvh] w-[calc(100%-2rem)] overflow-y-auto rounded-lg ${operation.action === 'detalle' ? 'sm:max-w-3xl' : 'sm:max-w-xl'}`}>
      <DialogHeader><DialogTitle>{title}</DialogTitle>
        <DialogDescription>{row ? row.nombre + ' · ' + months[month - 1] + ' ' + year + (batch ? ' · ' + workPeriod(batch) : '') : 'Año escolar ' + year}</DialogDescription>
      </DialogHeader>
      {operation.action === 'detalle' && row ? <>
        <dl className="grid gap-3 text-sm sm:grid-cols-2">
        {[
          ['Modalidad', contractLabels[row.tipo_contrato]], ['Inicio', row.fecha_inicio], ['Fin', row.fecha_fin ?? 'No indicado'],
          ['Sueldo mensual', row.sueldo_mensual && money(row.sueldo_mensual)], ['Tarifa por hora', row.tarifa_hora && money(row.tarifa_hora)],
          ['Máximo mensual de horas', row.horas_max_mes], ['Observaciones', row.observaciones],
        ].filter(([, value]) => value != null).map(([label, value]) => <div key={label} className="break-words">
          <dt className="text-muted-foreground">{label}</dt><dd>{value}</dd>
        </div>)}
        </dl>
        <PayrollHistory row={row} open={open} />
      </> : <form onSubmit={submit} className="space-y-4">
        <fieldset disabled={busy} className="space-y-4">
          {operation.action === 'contrato' && <>
            {!row && <Field name="payroll-teacher" label="Docente"><select id="payroll-teacher" name="id_profesor" className={selectClass} required defaultValue="">
              <option value="">Seleccione un docente</option>{available.map((t) => <option key={t.id} value={t.id}>{t.nombre} · {t.dni}</option>)}
            </select>{!available.length && <p className="text-sm text-muted-foreground">Todos los docentes activos ya tienen contrato para este año.</p>}</Field>}
            <div className="grid gap-3 sm:grid-cols-2">
              <Field name="contract-kind" label="Modalidad"><select id="contract-kind" className={selectClass} value={kind}
                onChange={(e) => setKind(e.target.value as typeof kind)}>
                {Object.entries(contractLabels).map(([key, value]) => <option key={key} value={key}>{value}</option>)}
              </select></Field>
              <Field name="contract-amount" label={kind === 'por_horas' ? 'Tarifa por hora (S/)' : 'Sueldo mensual (S/)'}>
                <Input key={kind} id="contract-amount" name="importe" type="number" min="0.01" max="999999.99" step="0.01" required
                  defaultValue={(kind === 'por_horas' ? row?.tarifa_hora : row?.sueldo_mensual) ?? ''} />
              </Field>
              <Field name="contract-start" label="Inicio"><Input id="contract-start" name="fecha_inicio" type="date" required
                defaultValue={row?.fecha_inicio ?? year + '-03-01'} min={year + '-01-01'} max={year + '-12-31'} /></Field>
              <Field name="contract-end" label="Fin (opcional)"><Input id="contract-end" name="fecha_fin" type="date"
                defaultValue={row?.fecha_fin ?? ''} min={year + '-01-01'} max={year + '-12-31'} /></Field>
            </div>
            {kind === 'por_horas' && <Field name="contract-cap" label="Máximo de horas por mes (opcional)">
              <Input id="contract-cap" name="horas_max_mes" type="number" min="0" max="9999.9" step="0.1" defaultValue={row?.horas_max_mes ?? ''} />
            </Field>}
            <Field name="contract-note" label="Observaciones"><Textarea id="contract-note" name="observaciones" maxLength={300} defaultValue={row?.observaciones ?? ''} /></Field>
            <Label className="flex items-center gap-2"><input name="activo" type="checkbox" defaultChecked={row ? !!row.activo : true} /> Contrato activo</Label>
          </>}
          {operation.action === 'horas' && <>
            {(!batch || batch.desde) && <div className="grid gap-3 sm:grid-cols-2">
              <Field name="hours-start" label="Día trabajado o inicio del tramo">
                <Input id="hours-start" type="date" name="desde" min={earliest} max={lastWorkedDay} defaultValue={batch?.desde ?? ''} required />
              </Field>
              <Field name="hours-end" label="Fin del tramo (opcional si es un día)">
                <Input id="hours-end" type="date" name="hasta" min={earliest} max={lastWorkedDay} defaultValue={batch?.hasta ?? ''} />
              </Field>
            </div>}
            <Field name="worked-hours" label="Horas trabajadas"><Input id="worked-hours" name="horas" type="number" min="0" step="0.1"
              max={row?.horas_max_mes ?? '9999.9'} required defaultValue={batch?.horas ?? ''} /></Field>
            <Field name="hours-note" label="Observación"><Textarea id="hours-note" name="observacion" maxLength={300} defaultValue={batch?.estado === 'borrador' ? batch.observacion ?? '' : ''} /></Field>
            {batch?.estado === 'rechazado' && batch.observacion && <p className="text-sm">Motivo del rechazo: {batch.observacion}</p>}
            <Label className="flex items-center gap-2"><input name="enviar" type="checkbox" /> Enviar a revisión al guardar</Label>
          </>}
          {operation.action === 'revisar' && <>
            <p className="text-sm font-medium">{batch?.horas} horas enviadas</p>
            {!!batch?.observacion && <p className="text-sm">{batch.observacion}</p>}
            <Field name="hours-decision" label="Decisión"><select id="hours-decision" name="decision" className={selectClass}><option value="aprobar">Aprobar</option><option value="rechazar">Rechazar</option></select></Field>
            <Field name="review-note" label="Observación (obligatoria si rechaza)"><Textarea id="review-note" name="observacion" maxLength={300} /></Field>
          </>}
          {operation.action === 'pagar' && <>
            <div className="flex flex-wrap justify-between gap-2 border-b pb-3 text-sm">
              {batch && <span>Horas a pagar: <strong>{batch.horas} h</strong></span>}
              <span>Base: <strong>{money(base)}</strong></span>
              <span>Neto: <strong>{money((Math.round(Number(base) * 100)
                - Math.round(Number(deductions) * 100) + Math.round(Number(bonuses) * 100)) / 100)}</strong></span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field name="pay-date" label="Fecha del pago"><Input id="pay-date" name="fecha_pago" type="date" defaultValue={data.today} min={batch?.hasta ?? earliest} max={data.today} required /></Field>
              <Field name="pay-method" label="Medio"><select id="pay-method" name="metodo_pago" className={selectClass} defaultValue="transferencia">
                {Object.entries(paymentMethods).map(([key, value]) => <option key={key} value={key}>{value}</option>)}
              </select></Field>
              <Field name="pay-discount" label="Descuentos (S/)"><Input id="pay-discount" name="descuentos" type="number" min="0" step="0.01" value={deductions} onChange={(e) => setDeductions(e.target.value)} required /></Field>
              <Field name="pay-bonus" label="Bonificaciones (S/)"><Input id="pay-bonus" name="bonificaciones" type="number" min="0" step="0.01" value={bonuses} onChange={(e) => setBonuses(e.target.value)} required /></Field>
            </div>
            <Field name="pay-reference" label="Número de operación (opcional)"><Input id="pay-reference" name="numero_operacion" maxLength={50} /></Field>
            {partial && <Label className="flex items-start gap-2"><input name="confirmar_mes_parcial" type="checkbox" required /> Confirmo el registro del mes parcial; la base es el sueldo mensual sin prorrateo automático.</Label>}
            <p className="text-sm text-muted-foreground">Esta operación registra un pago ya realizado; no envía dinero.</p>
          </>}
        </fieldset>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" disabled={busy || (operation.action === 'contrato' && !row && !available.length)}>
          {busy ? 'Guardando…' : operation.action === 'pagar' ? 'Confirmar registro' : 'Guardar'}
        </Button>
      </form>}
    </DialogContent>
  </Dialog>;
}

function PayrollHistory({ row, open }: { row: PayrollContract; open: (operation: Operation) => void }) {
  return <div className="space-y-4">
    {row.tipo_contrato === 'por_horas' && <div className="space-y-2">
      <h3 className="text-sm font-semibold">Horas registradas</h3>
      <Table>
        <TableHeader><TableRow>{['Período trabajado', 'Horas', 'Estado', 'Acciones'].map(label => <TableHead key={label}>{label}</TableHead>)}</TableRow></TableHeader>
        <TableBody>
          {row.tramos.map(batch => <TableRow key={batch.id}>
            <TableCell>{workPeriod(batch)}</TableCell>
            <TableCell>{batch.horas} h</TableCell>
            <TableCell><Badge variant="outline">{batch.id_pago ? 'Pagadas' : hourLabels[batch.estado]}</Badge></TableCell>
            <TableCell>{!batch.id_pago && !!row.mes_habilitado && (batch.estado === 'enviado' ?
              <Button size="sm" variant="outline" onClick={() => open({ action: 'revisar', row, batch })}>Revisar horas</Button> :
              batch.estado === 'aprobado' ?
                <Button size="sm" onClick={() => open({ action: 'pagar', row, batch })}>Registrar pago</Button> :
                <Button size="sm" variant="outline" onClick={() => open({ action: 'horas', row, batch })}>Editar horas</Button>)}</TableCell>
          </TableRow>)}
          {!row.tramos.length && <TableRow><TableCell colSpan={4}>No hay horas registradas.</TableCell></TableRow>}
        </TableBody>
      </Table>
    </div>}
    <div className="space-y-2">
      <h3 className="text-sm font-semibold">Historial de pagos</h3>
      <Table>
        <TableHeader><TableRow>{['Fecha del pago', 'Período liquidado', 'Medio y operación', 'Importes'].map(label => <TableHead key={label}>{label}</TableHead>)}</TableRow></TableHeader>
        <TableBody>
          {row.pagos.map(payment => {
            const batch = payment.id_horas ? row.tramos.find(item => item.id === payment.id_horas) : row.tramos.find(item => !item.desde);
            return <TableRow key={payment.id}>
              <TableCell>{displayDate(payment.fecha)}</TableCell>
              <TableCell>{workPeriod(batch)}{batch && <span className="block text-xs text-muted-foreground">{batch.horas} h</span>}</TableCell>
              <TableCell>{paymentMethods[payment.metodo]}{payment.referencia && <span className="block break-all text-xs text-muted-foreground">{payment.referencia}</span>}</TableCell>
              <TableCell><strong>{money(payment.neto)}</strong><span className="block text-xs text-muted-foreground">Base: {money(payment.base)}</span>
                {!!Number(payment.descuentos) && <span className="block text-xs text-muted-foreground">Descuentos: {money(payment.descuentos)}</span>}
                {!!Number(payment.bonificaciones) && <span className="block text-xs text-muted-foreground">Bonificaciones: {money(payment.bonificaciones)}</span>}</TableCell>
            </TableRow>;
          })}
          {!row.pagos.length && <TableRow><TableCell colSpan={4}>No hay pagos registrados.</TableCell></TableRow>}
        </TableBody>
      </Table>
    </div>
  </div>;
}
