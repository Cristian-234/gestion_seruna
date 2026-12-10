'use client';

import { useConfirmation } from '@/components/common/ConfirmationProvider';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { Clock3, RefreshCw } from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { conceptLabel, money, type Concept } from '@/lib/treasury';

type Year = { anio: number; activo: number };
type Fee = { id: number; matricula: number; nombre: string; dni: string; tipo_cuota: Concept; mes: number | null;
  anio: number; vencimiento: string; dias: number; saldo: string; recargo_mora: string };
type Report = { marcadas: number; recargos: number; totalCentimos: number; politicaHabilitada: boolean };

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, { cache: 'no-store', ...init });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'No se pudo completar la operación.');
  return data;
}

export default function DelinquencyPage() {
  const confirmAction = useConfirmation();
  const [years, setYears] = useState<Year[]>();
  const [year, setYear] = useState<number>();
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [retry, setRetry] = useState(0);
  const [loading, setLoading] = useState(false);
  const [fees, setFees] = useState<Fee[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [report, setReport] = useState<Report>();
  useEffect(() => {
    let current = true;
    request<{ years: Year[] }>('/api/cobranzas')
      .then((data) => { if (current) setYears(data.years); })
      .catch((err: Error) => { if (current) setError(err.message); });
    return () => { current = false; };
  }, [retry]);
  const selected = year ?? years?.[0]?.anio;
  useEffect(() => {
    if (!selected) return;
    let current = true;
    setLoading(true);
    request<{ cuotas: Fee[] }>('/api/morosidad?' + new URLSearchParams({ anio: String(selected), q: query }))
      .then((data) => { if (current) setFees(data.cuotas); })
      .catch((err: Error) => { if (current) setError(err.message); })
      .finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [selected, query, retry]);

  async function run() {
    if (!selected || busy || !await confirmAction({ title: `Procesar cuotas de ${selected}`,
      description: 'Si la política de intereses está habilitada, se aplicará a las pensiones elegibles.', confirmText: 'Procesar cuotas' })) return;
    setBusy(true);
    setReport(undefined);
    setError('');
    try {
      setReport(await request<Report>('/api/morosidad', { method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ anio: selected }) }));
      setRetry((v) => v + 1);
    } catch (err) { setError(err instanceof Error ? err.message : 'No se pudo procesar.'); }
    finally { setBusy(false); }
  }

  const total = fees.reduce((sum, fee) => sum + Math.round(Number(fee.saldo) * 100), 0);
  return <div className="space-y-5">
    <PageTitle title="Morosidad" icon={Clock3}>
      <Button asChild variant="outline"><Link href="/admin/tesoreria">Volver a Tesorería</Link></Button>
      <Button disabled={!selected || busy} onClick={run}><RefreshCw className="mr-2 h-4 w-4" />{busy ? 'Procesando…' : 'Procesar vencimientos'}</Button>
    </PageTitle>
    <form className="flex flex-wrap items-end gap-3" onSubmit={(e) => { e.preventDefault(); setError(''); setQuery(search.trim()); }}>
      <div className="space-y-1"><Label htmlFor="mora-year">Año escolar</Label>
        <select id="mora-year" className="h-10 rounded-md border border-input bg-background px-3 text-sm"
          value={selected ?? ''} disabled={busy} onChange={(e) => { setYear(Number(e.target.value)); setReport(undefined); setError(''); }}>
          {!years?.length && <option value="">Sin años</option>}
          {years?.map((row) => <option key={row.anio} value={row.anio}>{row.anio}{row.activo ? ' (activo)' : ''}</option>)}
        </select>
      </div>
      <div className="space-y-1"><Label htmlFor="mora-search">Estudiante</Label>
        <Input id="mora-search" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Nombre o DNI" maxLength={100} />
      </div>
      <Button variant="outline" type="submit">Buscar</Button>
    </form>
    {error && <p role="alert" className="text-sm text-destructive">{error} <Button size="sm" variant="outline"
      onClick={() => { setError(''); setRetry((v) => v + 1); }}>Reintentar</Button></p>}
    {report && <p role="status" className="border-b pb-3 text-sm">
      {report.marcadas} cuotas marcadas. {report.recargos} recargos aplicados ({money(report.totalCentimos / 100)}).
      {!report.politicaHabilitada && ' No hay una política de intereses habilitada para el año.'}
    </p>}
    {(loading || (!years && !error)) && <p role="status" className="text-sm text-muted-foreground">Cargando…</p>}
    {!loading && !error && years && <>
      <div className="flex flex-wrap gap-4 border-b pb-3 text-sm">
        <span>Cuotas vencidas: <strong>{fees.length}</strong></span>
        <span>Saldo vencido: <strong>{money(total / 100)}</strong></span>
      </div>
      <Table><TableHeader><TableRow>{['Estudiante', 'Concepto', 'Venció', 'Días', 'Interés', 'Saldo', 'Acción'].map((h) => <TableHead key={h}>{h}</TableHead>)}</TableRow></TableHeader>
        <TableBody>{fees.map((fee) => <TableRow key={fee.id}>
          <TableCell className="font-medium">{fee.nombre}<span className="block text-xs text-muted-foreground">{fee.dni}</span></TableCell>
          <TableCell>{conceptLabel(fee)}</TableCell><TableCell>{fee.vencimiento}</TableCell><TableCell>{fee.dias}</TableCell>
          <TableCell>{money(fee.recargo_mora)}</TableCell><TableCell>{money(fee.saldo)}</TableCell>
          <TableCell><Button asChild variant="outline" size="sm"><Link href={'/admin/tesoreria?matricula=' + fee.matricula}>Ver cuenta</Link></Button></TableCell>
        </TableRow>)}
        {!fees.length && <TableRow><TableCell colSpan={7}>No se encontraron cuotas vencidas.</TableCell></TableRow>}</TableBody>
      </Table>
    </>}
  </div>;
}
