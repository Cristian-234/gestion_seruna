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
import { contractLabels, hourLabels, paymentMethods, type PayrollContract, type PayrollData } from '@/lib/teacher-payroll';
import { money } from '@/lib/treasury';

const endpoint = '/api/planilla-docente';
const selectClass = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';
const months = Array.from({ length: 12 }, (_, i) =>
  new Intl.DateTimeFormat('es-PE', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2020, i, 1))));
type Operation = { action: 'contrato'; row?: PayrollContract } | { action: 'horas' | 'revisar' | 'pagar' | 'detalle'; row: PayrollContract };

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
  const paid = rows.filter((row) => row.id_pago);
  const total = paid.reduce((sum, row) => sum + Math.round(Number(row.monto_neto) * 100), 0);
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
        <span>Contratos: <strong>{rows.length}</strong></span><span>Pagos: <strong>{paid.length}</strong></span>
        <span>Total pagado: <strong>{money(total / 100)}</strong></span>
      </div>
      <Table>
        <TableHeader><TableRow>{['Docente', 'Contrato', 'Horas del mes', 'Base', 'Pago', 'Acciones'].map((h) => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader>
        <TableBody>{rows.map((row) => {
          const canAct = !!row.mes_habilitado && !row.id_pago;
          return <TableRow key={row.id}>
            <TableCell className="font-medium">{row.nombre}<span className="block text-xs text-muted-foreground">{row.dni}</span></TableCell>
            <TableCell>{contractLabels[row.tipo_contrato]}
              <span className="block text-xs text-muted-foreground">{row.activo ? (row.mes_habilitado ? 'Vigente para el mes' : 'Fuera del período') : 'Inactivo'}</span>
            </TableCell>
            <TableCell>{row.tipo_contrato === 'sueldo_fijo' ? 'No aplica' : row.estado_horas
              ? <><Badge variant="outline">{hourLabels[row.estado_horas]}</Badge> <span>{row.horas_trabajadas} h</span></> : 'Sin registrar'}</TableCell>
            <TableCell>{row.base !== null ? money(row.base) : 'Pendiente'}</TableCell>
            <TableCell>{row.id_pago ? <Badge variant="default">{money(row.monto_neto ?? 0)}</Badge> : 'Sin pago'}</TableCell>
            <TableCell><div className="flex flex-wrap gap-1">
              <Button variant="ghost" size="sm" onClick={() => setOperation(row.con_movimientos ? { action: 'detalle', row } : { action: 'contrato', row })}>
                {row.con_movimientos ? 'Ver detalle' : 'Editar contrato'}
              </Button>
              {canAct && row.tipo_contrato === 'por_horas' && (!row.estado_horas || ['borrador', 'rechazado'].includes(row.estado_horas)) &&
                <Button variant="outline" size="sm" onClick={() => setOperation({ action: 'horas', row })}>Registrar horas</Button>}
              {canAct && row.estado_horas === 'enviado' &&
                <Button variant="outline" size="sm" onClick={() => setOperation({ action: 'revisar', row })}>Revisar horas</Button>}
              {canAct && (row.tipo_contrato === 'sueldo_fijo' || row.estado_horas === 'aprobado') &&
                <Button size="sm" onClick={() => setOperation({ action: 'pagar', row })}>Registrar pago</Button>}
            </div></TableCell>
          </TableRow>;
        })}
        {!rows.length && <TableRow><TableCell colSpan={6}>No se encontraron contratos para ese año.</TableCell></TableRow>}</TableBody>
      </Table>
    </>}
    {operation && data && activeYear && <PayrollDialog operation={operation} data={data} year={activeYear} month={activeMonth}
      close={() => setOperation(undefined)} saved={(text) => { setOperation(undefined); setNotice(text); setRevision((v) => v + 1); }} />}
  </div>;
}

function PayrollDialog({ operation, data, year, month, close, saved }: {
  operation: Operation; data: PayrollData; year: number; month: number; close: () => void; saved: (text: string) => void;
}) {
  const row = operation.row;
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
    else if (action === 'horas') body = { ...fields, action, id: row!.id, mes: month, enviar: fields.enviar === 'on' };
    else if (action === 'revisar') body = { ...fields, action, id: row!.id, mes: month, aprobar: fields.decision === 'aprobar' };
    else body = { ...fields, action, id: row!.id, mes: month, confirmar_mes_parcial: fields.confirmar_mes_parcial === 'on' };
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
  return <Dialog open onOpenChange={(open) => { if (!open && !busy) close(); }}>
    <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
      <DialogHeader><DialogTitle>{title}</DialogTitle>
        <DialogDescription>{row ? row.nombre + ' · ' + months[month - 1] + ' ' + year : 'Año escolar ' + year}</DialogDescription>
      </DialogHeader>
      {operation.action === 'detalle' && row ? <dl className="grid gap-3 text-sm sm:grid-cols-2">
        {[
          ['Modalidad', contractLabels[row.tipo_contrato]], ['Inicio', row.fecha_inicio], ['Fin', row.fecha_fin ?? 'No indicado'],
          ['Sueldo mensual', row.sueldo_mensual && money(row.sueldo_mensual)], ['Tarifa por hora', row.tarifa_hora && money(row.tarifa_hora)],
          ['Máximo mensual de horas', row.horas_max_mes], ['Observaciones', row.observaciones],
          ['Estado de horas', row.estado_horas && hourLabels[row.estado_horas]], ['Observación de horas', row.observacion_horas],
          ['Fecha de pago', row.fecha_pago], ['Medio', row.metodo_pago && paymentMethods[row.metodo_pago]],
          ['Número de operación', row.numero_operacion], ['Base liquidada', row.monto_base && money(row.monto_base)],
          ['Descuentos', row.descuentos && money(row.descuentos)], ['Bonificaciones', row.bonificaciones && money(row.bonificaciones)],
          ['Neto pagado', row.monto_neto && money(row.monto_neto)],
        ].filter(([, value]) => value != null).map(([label, value]) => <div key={label} className="break-words">
          <dt className="text-muted-foreground">{label}</dt><dd>{value}</dd>
        </div>)}
      </dl> : <form onSubmit={submit} className="space-y-4">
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
            <Field name="worked-hours" label="Horas trabajadas"><Input id="worked-hours" name="horas" type="number" min="0" step="0.1"
              max={row?.horas_max_mes ?? '9999.9'} required defaultValue={row?.horas_trabajadas ?? ''} /></Field>
            <Field name="hours-note" label="Observación"><Textarea id="hours-note" name="observacion" maxLength={300} defaultValue={row?.estado_horas === 'borrador' ? row.observacion_horas ?? '' : ''} /></Field>
            {row?.estado_horas === 'rechazado' && row.observacion_horas && <p className="text-sm">Motivo del rechazo: {row.observacion_horas}</p>}
            <Label className="flex items-center gap-2"><input name="enviar" type="checkbox" /> Enviar a revisión al guardar</Label>
          </>}
          {operation.action === 'revisar' && <>
            <p className="text-sm font-medium">{row?.horas_trabajadas} horas enviadas</p>
            {!!row?.observacion_horas && <p className="text-sm">{row.observacion_horas}</p>}
            <Field name="hours-decision" label="Decisión"><select id="hours-decision" name="decision" className={selectClass}><option value="aprobar">Aprobar</option><option value="rechazar">Rechazar</option></select></Field>
            <Field name="review-note" label="Observación (obligatoria si rechaza)"><Textarea id="review-note" name="observacion" maxLength={300} /></Field>
          </>}
          {operation.action === 'pagar' && <>
            <div className="flex flex-wrap justify-between gap-2 border-b pb-3 text-sm">
              <span>Base: <strong>{money(row?.base ?? 0)}</strong></span>
              <span>Neto: <strong>{money((Math.round(Number(row?.base ?? 0) * 100)
                - Math.round(Number(deductions) * 100) + Math.round(Number(bonuses) * 100)) / 100)}</strong></span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Field name="pay-date" label="Fecha del pago"><Input id="pay-date" name="fecha_pago" type="date" defaultValue={data.today} min={earliest} max={data.today} required /></Field>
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
