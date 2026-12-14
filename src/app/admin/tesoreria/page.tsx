'use client';

import { useEffect, useState, type FormEvent } from 'react';
import { Download, Wallet } from 'lucide-react';
import Link from 'next/link';
import { PageTitle } from '@/components/common/PageTitle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { conceptLabel, feeStates, methods, money, type TreasuryEnrollment, type TreasuryFee, type TreasuryPayment, type TreasuryStatement } from '@/lib/treasury';

const endpoint = '/api/cobranzas';
const selectStyle = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';
type Year = { anio: number; activo: number };
type TreasuryList = { years: Year[]; year: number | null; rows: TreasuryEnrollment[] };
type Operation = { action: 'cobrar' | 'descuento'; fee: TreasuryFee } | { action: 'anular'; payment: TreasuryPayment };

async function api<T>(query = '', body?: object, signal?: AbortSignal): Promise<T> {
  const res = await fetch(endpoint + query, {
    cache: 'no-store', method: body ? 'POST' : 'GET', signal,
    headers: body ? { 'Content-Type': 'application/json' } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const value = await res.json();
  if (!res.ok) throw new Error(value.error || 'No se pudo completar la operación.');
  return value;
}

function useData<T>(query: string | null, revision = 0) {
  const key = query === null ? null : query + '#' + revision;
  const [result, setResult] = useState<{ key: string; data?: T; error?: string }>();
  useEffect(() => {
    if (query === null || key === null) return;
    const controller = new AbortController();
    api<T>(query, undefined, controller.signal).then((data) => { if (!controller.signal.aborted) setResult({ key, data }); })
      .catch((e: Error) => {
        if (!controller.signal.aborted) setResult(previous => ({ key, error: e.message, data: previous?.data }));
      });
    return () => controller.abort();
  }, [query, key]);
  return { loading: key !== null && result?.key !== key, data: result?.key === key && !result.error ? result.data : undefined,
    previousData: result?.data,
    error: result?.key === key ? result.error : undefined };
}

export default function TreasuryPage() {
  const [year, setYear] = useState<number>();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [student, setStudent] = useState<number | null>();
  const [revision, setRevision] = useState(0);
  const [operation, setOperation] = useState<Operation>();
  const [notice, setNotice] = useState<{ text: string; id?: number }>();
  useEffect(() => {
    const id = Number(new URLSearchParams(window.location.search).get('matricula'));
    setStudent(Number.isSafeInteger(id) && id > 0 ? id : null);
  }, []);
  const list = useData<TreasuryList>(student === null ?
    '?' + new URLSearchParams({ vista: 'lista', q: query, ...(year ? { anio: String(year) } : {}) }) : null, revision);
  const years = list.previousData?.years ?? [];
  const activeYear = year ?? list.previousData?.year;
  const statement = useData<TreasuryStatement>(student ? '?matricula=' + student : null, revision);
  const error = list.error || statement.error;
  const account = statement.data;

  return <div className="space-y-5">
    <PageTitle title="Tesorería" icon={Wallet}>
      <Button asChild variant="outline"><Link href="/admin/tesoreria/morosidad">Morosidad</Link></Button>
      <Button asChild variant="outline"><Link href="/admin/tesoreria/planilla">Planilla docente</Link></Button>
    </PageTitle>
    {error && <p role="alert" className="text-sm text-destructive">{error} <Button variant="outline" size="sm" onClick={() => setRevision((v) => v + 1)}>Reintentar</Button></p>}
    {(student === undefined || list.loading || statement.loading) && <p role="status" className="text-sm text-muted-foreground">Cargando…</p>}
    {notice && <div className="flex flex-wrap items-center gap-3 border-b pb-3 text-sm">
      <p role="status">{notice.text}</p>{notice.id && <ReceiptButton id={notice.id} />}
    </div>}
    {student === null && <>
      <form className="grid items-end gap-3 sm:grid-cols-[10rem_minmax(0,20rem)_auto] sm:justify-start" onSubmit={(e) => { e.preventDefault(); setQuery(search.trim()); }}>
        <div className="space-y-1"><Label htmlFor="treasury-year">Año escolar</Label>
          <select className={selectStyle} id="treasury-year" value={activeYear ?? ''} onChange={(e) => setYear(Number(e.target.value))}>
            {!years.length && <option value="">{list.loading ? 'Cargando…' : 'Sin años'}</option>}
            {years.map((y) => <option key={y.anio} value={y.anio}>{y.anio}{y.activo ? ' (activo)' : ''}</option>)}
          </select>
        </div>
        <div className="space-y-1"><Label htmlFor="treasury-search">Estudiante</Label>
          <Input id="treasury-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nombre o DNI" maxLength={100} />
        </div>
        <Button type="submit" variant="outline">Buscar</Button>
      </form>
      {list.data && <Table>
        <TableHeader><TableRow><TableHead>Estudiante</TableHead><TableHead>DNI</TableHead><TableHead>Sección</TableHead><TableHead>Acción</TableHead></TableRow></TableHeader>
        <TableBody>{list.data.rows.map((row) => <TableRow key={row.id}>
          <TableCell className="font-medium">{row.nombre}</TableCell><TableCell>{row.dni}</TableCell>
          <TableCell className="capitalize">{row.grado}° {row.seccion} · {row.nivel}</TableCell>
          <TableCell><Button variant="outline" size="sm" onClick={() => { setStudent(row.id); setNotice(undefined); }}>Ver estado de cuenta</Button></TableCell>
        </TableRow>)}
        {!list.data.rows.length && <TableRow><TableCell colSpan={4}>No se encontraron matrículas.</TableCell></TableRow>}</TableBody>
      </Table>}
      {list.data?.rows.length === 50 && <p className="text-sm text-muted-foreground">Se muestran 50 resultados. Busca por nombre o DNI para acotar la lista.</p>}
    </>}
    {!!student && <Button variant="outline" onClick={() => { setStudent(null); setNotice(undefined); }}>Volver a la lista</Button>}
    {account && <>
      <div className="flex flex-wrap items-baseline justify-between gap-3 border-b pb-3">
        <div><h2 className="text-xl font-semibold">{account.alumno.nombre}</h2><p className="text-sm text-muted-foreground">DNI: {account.alumno.dni}</p></div>
        <p className="text-sm">Saldo total: <strong>{money(account.cuotas.reduce((total, fee) => total + Math.round(Number(fee.saldo) * 100), 0) / 100)}</strong></p>
      </div>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Cuotas</h2>
        <Table><TableHeader><TableRow>{['Concepto', 'Vence', 'Total', 'Abonado', 'Saldo', 'Estado', 'Acciones'].map((h) => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader>
          <TableBody>{account.cuotas.map((fee) => <TableRow key={fee.id}>
            <TableCell className="font-medium">{conceptLabel(fee)}
              {Number(fee.descuento) > 0 && <span className="block text-xs text-muted-foreground">Descuento: {money(fee.descuento)}</span>}
              {Number(fee.recargo_mora) > 0 && <span className="block text-xs text-muted-foreground">Interés: {money(fee.recargo_mora)}</span>}
            </TableCell>
            <TableCell>{fee.fecha_vencimiento}</TableCell><TableCell>{money(fee.monto_final)}</TableCell>
            <TableCell>{money(fee.abonado)}</TableCell><TableCell>{money(fee.saldo)}</TableCell>
            <TableCell><div className="flex flex-wrap gap-1"><Badge variant="outline">{feeStates[fee.estado]}</Badge>
              {!!fee.vencida && <Badge variant="destructive">Vencida</Badge>}</div></TableCell>
            <TableCell><div className="flex flex-wrap gap-1">
              {Number(fee.saldo) > 0 && fee.estado !== 'anulado' && fee.estado !== 'pagado' &&
                <Button size="sm" onClick={() => setOperation({ action: 'cobrar', fee })}>Cobrar</Button>}
              {fee.estado !== 'anulado' && <Button variant="ghost" size="sm" onClick={() => setOperation({ action: 'descuento', fee })}>Descuento</Button>}
            </div></TableCell>
          </TableRow>)}
          {!account.cuotas.length && <TableRow><TableCell colSpan={7}>Esta matrícula no tiene cuotas registradas.</TableCell></TableRow>}</TableBody>
        </Table>
      </section>
      <section className="space-y-2">
        <h2 className="text-lg font-semibold">Pagos y recibos</h2>
        <Table><TableHeader><TableRow>{['Recibo', 'Concepto', 'Importe', 'Método', 'Estado', 'Acciones'].map((h) => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader>
          <TableBody>{account.pagos.map((p) => <TableRow key={p.id}>
            <TableCell className="font-medium">{p.recibo_numero}<span className="block text-xs text-muted-foreground">{p.fecha}</span></TableCell>
            <TableCell>{conceptLabel(p)}</TableCell><TableCell>{money(p.monto_pagado)}</TableCell><TableCell>{methods[p.metodo_pago]}</TableCell>
            <TableCell><Badge variant={p.anulado ? 'destructive' : 'outline'}>{p.anulado ? 'Anulado' : 'Registrado'}</Badge>
              {p.motivo_anulacion && <span className="block max-w-52 break-words text-xs">{p.motivo_anulacion}</span>}
            </TableCell>
            <TableCell><div className="flex flex-wrap gap-1"><ReceiptButton id={p.id} />
              {!p.anulado && <Button variant="ghost" size="sm" onClick={() => setOperation({ action: 'anular', payment: p })}>Anular</Button>}
            </div></TableCell>
          </TableRow>)}
          {!account.pagos.length && <TableRow><TableCell colSpan={6}>No hay pagos registrados.</TableCell></TableRow>}</TableBody>
        </Table>
      </section>
    </>}
    {operation && <OperationDialog operation={operation} close={() => setOperation(undefined)} saved={(message, id) => {
      setOperation(undefined); setNotice({ text: message, id }); setRevision((v) => v + 1);
    }} />}
  </div>;
}

function ReceiptButton({ id }: { id: number }) {
  return <Button asChild variant="outline" size="sm"><a href={endpoint + '?recibo=' + id}>
    <Download className="mr-2 h-4 w-4" /> Recibo PDF
  </a></Button>;
}

function OperationDialog({ operation, close, saved }: { operation: Operation; close: () => void; saved: (message: string, id?: number) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const title = { cobrar: 'Registrar cobro', descuento: 'Ajustar descuento', anular: 'Anular pago' }[operation.action];
  const row = operation.action === 'anular' ? operation.payment : operation.fee;
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError('');
    const data = Object.fromEntries(new FormData(event.currentTarget));
    try {
      const result = await api<{ id_pago?: number; recibo_generado?: string }>('', { ...data, action: operation.action, id: row.id });
      saved(operation.action === 'cobrar' ? 'Pago registrado: ' + result.recibo_generado
        : operation.action === 'anular' ? 'Pago anulado y saldo actualizado.' : 'Descuento actualizado.', result.id_pago);
    } catch (e) { setError(e instanceof Error ? e.message : 'Error inesperado.'); }
    finally { setBusy(false); }
  }
  return <Dialog open onOpenChange={(open) => { if (!open && !busy) close(); }}>
    <DialogContent className="max-h-[90dvh] overflow-auto">
      <DialogHeader><DialogTitle>{title}</DialogTitle><DialogDescription>
        {conceptLabel(row)}{operation.action === 'anular' ? ' · ' + operation.payment.recibo_numero
          : operation.action === 'cobrar' ? ' · Saldo: ' + money(operation.fee.saldo) : ' · Original: ' + money(operation.fee.monto_original)}
      </DialogDescription></DialogHeader>
      <form onSubmit={submit} className="space-y-4">
        <fieldset disabled={busy} className="space-y-4">
          {operation.action !== 'anular' && <div className="space-y-1"><Label htmlFor="treasury-amount">{operation.action === 'cobrar' ? 'Importe en soles' : 'Descuento total en soles'}</Label>
            <Input id="treasury-amount" name="importe" type="number" step="0.01" min={operation.action === 'cobrar' ? '0.01' : '0'}
              max={operation.action === 'cobrar' ? operation.fee.saldo : operation.fee.monto_original}
              defaultValue={operation.action === 'cobrar' ? operation.fee.saldo : operation.fee.descuento} required />
          </div>}
          {operation.action === 'cobrar' ? <>
            <div className="space-y-1"><Label htmlFor="treasury-method">Método</Label><select id="treasury-method" name="metodo" className={selectStyle}>
              {Object.entries(methods).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select></div>
            <div className="space-y-1"><Label htmlFor="treasury-reference">Número de operación (opcional)</Label><Input name="operacion" id="treasury-reference" maxLength={50} /></div>
          </> : <div className="space-y-1"><Label htmlFor="treasury-reason">Motivo</Label>
            <Textarea name="motivo" id="treasury-reason" maxLength={300} required />
          </div>}
        </fieldset>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        <Button type="submit" variant={operation.action === 'anular' ? 'destructive' : 'default'} disabled={busy}>
          {busy ? 'Procesando…' : operation.action === 'anular' ? 'Confirmar anulación' : 'Guardar'}
        </Button>
      </form>
    </DialogContent>
  </Dialog>;
}
