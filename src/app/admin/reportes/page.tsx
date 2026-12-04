'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { FileSpreadsheet, FileText } from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { levelLabels, reportTitles, type AttendanceGroup, type PaymentStatus, type ReportFormat, type ReportKind, type ReportLevel, type ReportOptions, type ReportPreview } from '@/lib/academic-reports';
import { money } from '@/lib/treasury';

const endpoint = '/api/reportes/academicos';
const selectClass = 'h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm';

async function load<T>(query: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(endpoint + query, { cache: 'no-store', signal });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? 'No se pudo consultar el reporte.');
  return body;
}

export default function ReportsPage() {
  const [tipo, setTipo] = useState<ReportKind>('matricula');
  const [year, setYear] = useState('');
  const [cashYear, setCashYear] = useState('');
  const [level, setLevel] = useState<ReportLevel>('todos');
  const [section, setSection] = useState('');
  const [term, setTerm] = useState('1');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [group, setGroup] = useState<AttendanceGroup>('estudiantes');
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus>('todos');
  const [reload, setReload] = useState(0);
  const [optionsResult, setOptionsResult] = useState<{ data?: ReportOptions; error?: string }>();
  const [previewResult, setPreviewResult] = useState<{ key: string; data?: ReportPreview; error?: string }>();
  const [exporting, setExporting] = useState<ReportFormat>();
  const [exportError, setExportError] = useState('');
  const [success, setSuccess] = useState('');
  const options = optionsResult?.data;
  const payments = tipo === 'pagos';
  const dated = tipo === 'asistencia' || payments;
  const teachers = tipo === 'asistencia' && group === 'docentes';
  const today = new Date(Date.now() - 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const cashYears = options?.aniosCobro ?? [];
  const selectedYear = payments ? cashYear || (cashYears.includes(Number(today.slice(0, 4))) ? today.slice(0, 4) : String(cashYears[0] ?? '')) :
    year || String(options?.anios[0]?.anio ?? '');
  const minDate = selectedYear && selectedYear + '-01-01';
  const maxDate = selectedYear && selectedYear + '-12-31';
  const currentYear = selectedYear === today.slice(0, 4);
  const desde = from || (currentYear ? today.slice(0, 8) + '01' : minDate);
  const hasta = to || (currentYear ? today : maxDate);
  const validDates = !!desde && !!hasta && desde >= minDate && hasta <= maxDate && desde <= hasta;
  const selectedSection = section || (tipo === 'calificaciones' ? '' : 'todos');
  const sections = options?.secciones.filter((s) => level === 'todos' || s.nivel === level) ?? [];
  const filters = {
    tipo, anio: selectedYear, nivel: teachers ? 'todos' : level,
    ...(section && !teachers ? { seccion: section } : {}),
    ...(tipo === 'calificaciones' ? { bimestre: term } : {}),
    ...(dated ? { desde, hasta } : {}),
    ...(tipo === 'asistencia' ? { grupo: group } : {}),
    ...(payments ? { estadoPago: paymentStatus } : {}),
  };
  const ready = !!selectedYear && (tipo !== 'calificaciones' || !!section) && (!dated || validDates);
  const query = ready ? '?' + new URLSearchParams(filters) : null;
  const key = query + '#' + reload;
  const preview = previewResult?.key === key ? previewResult : undefined;

  useEffect(() => {
    const abort = new AbortController();
    load<ReportOptions>('', abort.signal).then((data) => { if (!abort.signal.aborted) setOptionsResult({ data }); })
      .catch((error: Error) => { if (!abort.signal.aborted) setOptionsResult({ error: error.message }); });
    return () => abort.abort();
  }, [reload]);

  useEffect(() => {
    if (query === null) return;
    const abort = new AbortController();
    load<ReportPreview>(query, abort.signal).then((data) => { if (!abort.signal.aborted) setPreviewResult({ key, data }); })
      .catch((error: Error) => { if (!abort.signal.aborted) setPreviewResult({ key, error: error.message }); });
    return () => abort.abort();
  }, [query, key]);

  function clearMessage() { setSuccess(''); setExportError(''); }
  function resetDates() { setFrom(''); setTo(''); }

  async function download(formato: ReportFormat) {
    clearMessage(); setExporting(formato);
    try {
      const response = await fetch(endpoint, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...filters, formato }),
      });
      if (!response.ok) throw new Error((await response.json()).error ?? 'No se pudo descargar el reporte.');
      const filename = /filename="([^"]+)"/.exec(response.headers.get('Content-Disposition') ?? '')?.[1] ??
        `reporte.${formato === 'pdf' ? 'pdf' : 'xlsx'}`;
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = url; link.download = filename;
      document.body.append(link);
      link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setSuccess('Descarga iniciada.');
    } catch (error) {
      setExportError(error instanceof Error ? error.message : 'No se pudo descargar el reporte.');
    } finally { setExporting(undefined); }
  }

  const error = optionsResult?.error || preview?.error || exportError;
  return <div className="min-w-0 space-y-5">
    <PageTitle title="Reportes académicos">
      <Button variant="outline" asChild><Link href="/admin/reportes/documentos"><FileText className="mr-2 h-4 w-4" /> Documentos individuales</Link></Button>
    </PageTitle>
    <Tabs value={tipo} onValueChange={(value) => { clearMessage(); setTipo(value as ReportKind); resetDates(); }}>
      <TabsList className="h-auto flex-wrap justify-start">
        <TabsTrigger value="matricula" disabled={!!exporting}>Matrícula</TabsTrigger>
        <TabsTrigger value="calificaciones" disabled={!!exporting}>Calificaciones</TabsTrigger>
        <TabsTrigger value="asistencia" disabled={!!exporting}>Asistencia</TabsTrigger>
        <TabsTrigger value="pagos" disabled={!!exporting}>Pagos</TabsTrigger>
      </TabsList>
    </Tabs>
    <fieldset disabled={!!exporting || !options} className="grid min-w-0 grid-cols-2 gap-3 border-y py-4 lg:grid-cols-4">
      <div className="min-w-0 space-y-1.5"><Label htmlFor="report-year">{payments ? 'Año de cobro' : 'Año escolar'}</Label>
        <select id="report-year" className={selectClass} value={selectedYear}
          onChange={(e) => { clearMessage(); resetDates(); (payments ? setCashYear : setYear)(e.target.value); }}>
          {!selectedYear && <option value="">Sin años</option>}
          {payments ? cashYears.map((y) => <option key={y} value={y}>{y}</option>) :
            options?.anios.map((y) => <option key={y.anio} value={y.anio}>{y.anio}{y.activo ? ' · Activo' : ''}</option>)}
        </select></div>
      {tipo === 'asistencia' && <div className="min-w-0 space-y-1.5"><Label htmlFor="report-group">Grupo</Label>
        <select id="report-group" className={selectClass} value={group}
          onChange={(e) => { clearMessage(); setGroup(e.target.value as AttendanceGroup); }}>
          <option value="estudiantes">Estudiantes</option><option value="docentes">Docentes</option>
        </select></div>}
      {!teachers && <><div className="min-w-0 space-y-1.5"><Label htmlFor="report-level">Nivel</Label>
        <select id="report-level" className={selectClass} value={level}
          onChange={(e) => { clearMessage(); setLevel(e.target.value as ReportLevel); setSection(''); }}>
          <option value="todos">Todos</option><option value="primaria">Primaria</option><option value="secundaria">Secundaria</option>
        </select></div>
      <div className="min-w-0 space-y-1.5"><Label htmlFor="report-section">Sección</Label>
        <select id="report-section" className={selectClass} value={selectedSection}
          onChange={(e) => { clearMessage(); setSection(e.target.value === 'todos' ? '' : e.target.value); }}>
          {tipo !== 'calificaciones' ? <option value="todos">Todas</option> : <option value="">Seleccionar</option>}
          {sections.map((s) => <option key={s.id} value={s.id}>{levelLabels[s.nivel]} {s.grado}° {s.seccion}{!s.activo ? ' · Inactiva' : ''}</option>)}
        </select></div></>}
      {tipo === 'calificaciones' && <div className="min-w-0 space-y-1.5"><Label htmlFor="report-term">Bimestre</Label>
        <select id="report-term" className={selectClass} value={term} onChange={(e) => { clearMessage(); setTerm(e.target.value); }}>
          {[1, 2, 3, 4].map((b) => <option key={b} value={b}>Bimestre {b}</option>)}
        </select></div>}
      {dated && <>
        <div className="min-w-0 space-y-1.5"><Label htmlFor="report-from">Desde</Label>
          <input id="report-from" type="date" className={selectClass} min={minDate} max={maxDate} value={desde}
            onChange={(e) => { clearMessage(); setFrom(e.target.value); }} /></div>
        <div className="min-w-0 space-y-1.5"><Label htmlFor="report-to">Hasta</Label>
          <input id="report-to" type="date" className={selectClass} min={minDate} max={maxDate} value={hasta}
            onChange={(e) => { clearMessage(); setTo(e.target.value); }} /></div>
      </>}
      {payments && <div className="min-w-0 space-y-1.5"><Label htmlFor="report-payment-status">Estado de pago</Label>
        <select id="report-payment-status" className={selectClass} value={paymentStatus}
          onChange={(e) => { clearMessage(); setPaymentStatus(e.target.value as PaymentStatus); }}>
          <option value="todos">Todos</option><option value="vigentes">Vigentes</option><option value="anulados">Anulados</option>
        </select></div>}
    </fieldset>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-base font-semibold">{reportTitles[tipo]}</h2>
        {preview?.data && <p className="text-sm text-muted-foreground">{preview.data.periodo} · {preview.data.total} registros</p>}
        {preview?.data?.resumen && <p className="mt-1 text-sm font-medium tabular-nums">{preview.data.resumen}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {([{ formato: 'pdf', label: 'PDF', icon: FileText }, { formato: 'excel', label: 'Excel', icon: FileSpreadsheet }] as const)
          .map(({ formato, label, icon: Icon }) => <Button key={formato} variant="outline" disabled={!preview?.data?.total || !!exporting}
            onClick={() => void download(formato)}><Icon className="mr-2 h-4 w-4" />{exporting === formato ? 'Generando…' : `Descargar ${label}`}</Button>)}
      </div>
    </div>
    {error && <div role="alert" className="flex flex-wrap items-center gap-3 text-sm text-destructive">{error}
      <Button size="sm" variant="outline" onClick={() => { clearMessage(); setReload((r) => r + 1); }}>Reintentar</Button>
    </div>}
    {success && <p role="status" className="text-sm text-muted-foreground">{success}</p>}
    {!error && (!options || (ready && !preview)) && <p role="status" className="text-sm text-muted-foreground">Cargando reporte…</p>}
    {options && !selectedYear && <p className="text-sm text-muted-foreground">No hay años escolares configurados.</p>}
    {!ready && options && selectedYear && tipo === 'calificaciones' && <p className="text-sm text-muted-foreground">Seleccione una sección para ver las calificaciones.</p>}
    {dated && selectedYear && !validDates && <p role="alert" className="text-sm text-destructive">Seleccione un rango válido dentro del año elegido.</p>}
    {preview?.data?.total === 0 && <p className="text-sm text-muted-foreground">No hay registros para los filtros seleccionados.</p>}
    {!!preview?.data?.total && <section className="space-y-2 border-t pt-3">
      <h3 className="text-sm font-semibold">Vista previa</h3>
      <Table>
        <TableHeader><TableRow>{preview.data.columnas.map((title) => <TableHead key={title} className="whitespace-nowrap">{title}</TableHead>)}</TableRow></TableHeader>
        <TableBody>{preview.data.filas.map((row, i) => <TableRow key={i}>
          {row.map((value, col) => <TableCell key={col} className={col === 1 || (tipo === 'calificaciones' && col >= 3 && col !== 5) ? 'min-w-36 whitespace-pre-wrap [overflow-wrap:anywhere]' : 'whitespace-nowrap'}>
            {tipo === 'pagos' && col === 7 ? money(Number(value)) : value === '' ? '—' : value}
          </TableCell>)}
        </TableRow>)}</TableBody>
      </Table>
      {preview.data.filas.length < preview.data.total && <p className="text-xs text-muted-foreground">Primeros {preview.data.filas.length} registros de {preview.data.total}.</p>}
    </section>}
  </div>;
}
