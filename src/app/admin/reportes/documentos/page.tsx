'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { ArrowLeft, FileText, Search } from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { levelLabels } from '@/lib/academic-reports';
import { enrollmentStates } from '@/lib/enrollment';
import { documentTitles, peruDate, type DocumentEnrollment, type DocumentSelection, type StudentDocumentKind } from '@/lib/student-documents';

const endpoint = '/api/reportes/documentos';
const selectClass = 'h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm';
type Year = { anio: number; activo: number };
type Result<T> = { key: string; data?: T; error?: string };

function useDocumentQuery<T>(path: string | null, retry: number) {
  const [result, setResult] = useState<Result<T>>();
  const key = path === null ? null : path + '#' + retry;
  useEffect(() => {
    if (path === null || key === null) return;
    const abort = new AbortController();
    fetch(endpoint + path, { cache: 'no-store', signal: abort.signal }).then(async (response) => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? 'No se pudo cargar la consulta.');
      if (!abort.signal.aborted) setResult({ key, data: body });
    }).catch((error: Error) => { if (!abort.signal.aborted) setResult({ key, error: error.message }); });
    return () => abort.abort();
  }, [path, key]);
  return result?.key === key ? result : undefined;
}

export default function DocumentsPage() {
  const [year, setYear] = useState('');
  const [draft, setDraft] = useState('');
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<number>();
  const [term, setTerm] = useState('');
  const [retry, setRetry] = useState(0);
  const [exporting, setExporting] = useState<StudentDocumentKind>();
  const [exportError, setExportError] = useState('');
  const [folio, setFolio] = useState('');
  const years = useDocumentQuery<{ anios: Year[] }>('', retry);
  const selectedYear = year || String(years?.data?.anios[0]?.anio ?? '');
  const roster = useDocumentQuery<{ matriculas: DocumentEnrollment[] }>(
    search && selectedYear ? '?' + new URLSearchParams({ anio: selectedYear, q: search }) : null, retry,
  );
  const details = useDocumentQuery<DocumentSelection>(selected ? '?matricula=' + selected : null, retry);
  const m = details?.data?.matricula;
  const periods = details?.data?.bimestres ?? [];
  const selectedTerm = term || String(periods.at(-1)?.bimestre ?? '');
  const error = exportError || details?.error || roster?.error || years?.error;
  const wait = !!exporting;

  function clearMessage() { setExportError(''); setFolio(''); }
  function choose(id?: number) { setSelected(id); setTerm(''); clearMessage(); }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.trim().length < 2) return;
    choose();
    if (search === draft.trim()) setRetry((r) => r + 1);
    setSearch(draft.trim());
  }

  async function download(tipo: StudentDocumentKind) {
    if (!m) return;
    clearMessage(); setExporting(tipo);
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tipo, matricula: m.id, ...(tipo === 'boleta_notas' ? { bimestre: Number(selectedTerm) } : {}) }),
      });
      if (!response.ok) throw new Error((await response.json()).error ?? 'No se pudo emitir el documento.');
      const filename = /filename="([^"]+)"/.exec(response.headers.get('Content-Disposition') ?? '')?.[1] ?? 'documento-escolar.pdf';
      const url = URL.createObjectURL(await response.blob());
      const link = document.createElement('a');
      link.href = url; link.download = filename;
      document.body.append(link);
      link.click(); link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setFolio(response.headers.get('X-Folio-Documento') ?? '');
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'No se pudo emitir el documento.');
    } finally { setExporting(undefined); }
  }

  return <div className="min-w-0 space-y-5">
    <PageTitle title="Documentos individuales">
      <Button variant="ghost" asChild><Link href="/admin/reportes"><ArrowLeft className="mr-2 h-4 w-4" /> Reportes</Link></Button>
    </PageTitle>
    <form onSubmit={submit} className="grid gap-3 border-y py-4 sm:grid-cols-[minmax(9rem,12rem)_minmax(0,1fr)_auto] sm:items-end">
      <div className="min-w-0 space-y-1.5">
        <Label htmlFor="document-year">Año escolar</Label>
        <select id="document-year" value={selectedYear} className={selectClass} disabled={wait || !years?.data?.anios.length}
          onChange={(e) => { setYear(e.target.value); choose(); }}>
          {!selectedYear && <option value="">Sin años</option>}
          {years?.data?.anios.map((y) => <option key={y.anio} value={y.anio}>{y.anio}{y.activo ? ' · Activo' : ''}</option>)}
        </select>
      </div>
      <div className="min-w-0 space-y-1.5">
        <Label htmlFor="document-search">Estudiante</Label>
        <Input id="document-search" type="search" placeholder="Nombre o documento" value={draft} maxLength={120} disabled={wait}
          onChange={(e) => setDraft(e.target.value)} className="h-9" />
      </div>
      <Button type="submit" size="sm" disabled={wait || !selectedYear || draft.trim().length < 2}><Search className="mr-2 h-4 w-4" /> Buscar</Button>
    </form>
    {error && <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive">{error}
      {!exportError && <Button size="sm" variant="outline" onClick={() => { clearMessage(); setRetry((r) => r + 1); }}>Reintentar</Button>}
    </div>}
    {(!years || (search && !roster)) && <p role="status" className="text-sm text-muted-foreground">Cargando matrículas…</p>}
    {roster?.data && !roster.data.matriculas.length && <p className="text-sm text-muted-foreground">No se encontraron matrículas.</p>}
    {!!roster?.data?.matriculas.length && <Table>
      <TableHeader><TableRow>{['Estudiante', 'Nivel y sección', 'Estado', ''].map((label) => <TableHead key={label}>{label}</TableHead>)}</TableRow></TableHeader>
      <TableBody>{roster.data.matriculas.map((row) => <TableRow key={row.id} data-state={selected === row.id ? 'selected' : undefined}>
        <TableCell className="min-w-36 font-medium">{row.nombre}<span className="block text-xs text-muted-foreground">{row.dni}</span></TableCell>
        <TableCell className="min-w-32">{levelLabels[row.nivel]} {row.grado}° {row.seccion}</TableCell>
        <TableCell>{enrollmentStates[row.estado]}</TableCell>
        <TableCell><Button variant="outline" size="sm" disabled={wait} onClick={() => choose(row.id)}
          aria-label={`Seleccionar ${row.nombre} (${row.dni})`} aria-pressed={row.id === selected}>Seleccionar</Button></TableCell>
      </TableRow>)}</TableBody>
    </Table>}
    {!!selected && !details && <p role="status" className="text-sm text-muted-foreground">Cargando matrícula…</p>}
    {m && <section className="space-y-4 border-t pt-4" aria-label="Emisión de documentos">
      <div><h2 className="text-base font-semibold">{m.nombre}</h2>
        <p className="text-sm text-muted-foreground">{m.anio} · {levelLabels[m.nivel]} {m.grado}° {m.seccion} · {enrollmentStates[m.estado]}</p>
        <p className="text-sm text-muted-foreground">Matrícula: {peruDate(m.fecha)}{m.fechaRetiro && ` · Salida: ${peruDate(m.fechaRetiro)}`}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <h3 className="text-sm font-medium">{documentTitles.certificado_matricula}</h3>
          <Button size="sm" variant="outline" disabled={wait} onClick={() => void download('certificado_matricula')}>
            <FileText className="mr-2 h-4 w-4" />{exporting === 'certificado_matricula' ? 'Emitiendo…' : 'Descargar constancia PDF'}
          </Button>
        </div>
        <div className="space-y-2">
          <h3 className="text-sm font-medium">{documentTitles.boleta_notas}</h3>
          {periods.length ? <div className="flex flex-wrap items-end gap-2">
            <div className="space-y-1"><Label htmlFor="document-term">Bimestre</Label>
              <select id="document-term" value={selectedTerm} disabled={wait} className={selectClass} onChange={(e) => { clearMessage(); setTerm(e.target.value); }}>
                {periods.map((p) => <option key={p.bimestre} value={p.bimestre}>{p.bimestre} · {p.notas} notas</option>)}
              </select></div>
            <Button size="sm" variant="outline" disabled={wait} onClick={() => void download('boleta_notas')}>
              <FileText className="mr-2 h-4 w-4" />{exporting === 'boleta_notas' ? 'Emitiendo…' : 'Descargar boleta PDF'}
            </Button>
          </div> : <p className="text-sm text-muted-foreground">No hay calificaciones registradas.</p>}
        </div>
      </div>
      {folio && <p role="status" className="text-sm text-muted-foreground">Descarga iniciada · Folio {folio}</p>}
    </section>}
  </div>;
}
