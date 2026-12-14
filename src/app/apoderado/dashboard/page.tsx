'use client';

import { useEffect, useState } from 'react';
import { Users } from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { PageTitle } from '@/components/common/PageTitle';
import { PrintGradesButton } from '@/components/common/PrintGradesButton';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { guardianLabels, type GuardianModule, type GuardianModules, type LinkedStudent } from '@/lib/guardian-portal';
import { conceptLabel, feeStates, methods, money } from '@/lib/treasury';
import { observationKinds } from '@/lib/student-records';
import type { GuardianNotice } from '@/lib/guardian-notices';
import { GuardianNotices } from './GuardianNotices';
import { GuardianInstitutionalNotices } from './GuardianInstitutionalNotices';

const api = '/api/portal-apoderado';
const selectClass = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';
const markLabels = { entrada: 'Entrada', salida: 'Salida', clase: 'Clase' };
const attendanceLabels = { presente: 'Presente', tardanza: 'Tardanza', ausente: 'Ausente', justificado: 'Justificado' };
const months = Array.from({ length: 12 }, (_, i) =>
  new Intl.DateTimeFormat('es-PE', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2020, i, 1))));
type ModuleData = Partial<GuardianModules['notas'] & GuardianModules['asistencia'] &
  GuardianModules['pagos'] & GuardianModules['observaciones']>;
type PortalDirectory = { estudiantes: LinkedStudent[]; inicio: { matricula: number; modulo: GuardianModule; datos: ModuleData } | null };

function usePortal<T>(query: string | null, revision: number) {
  const key = query === null ? null : query + '#' + revision;
  const [result, setResult] = useState<{ key: string; data?: T; error?: string }>();
  useEffect(() => {
    if (query === null || key === null) return;
    const abort = new AbortController();
    fetch(api + query, { cache: 'no-store', signal: abort.signal }).then(async (response) => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? 'No se pudo cargar la consulta.');
      if (!abort.signal.aborted) setResult({ key, data: body });
    }).catch((error: Error) => { if (!abort.signal.aborted) setResult({ key, error: error.message }); });
    return () => abort.abort();
  }, [query, key]);
  return result?.key === key ? result : undefined;
}

export default function GuardianDashboardPage() {
  const { usuario } = useAuth();
  const [studentId, setStudentId] = useState<number>();
  const [enrollmentId, setEnrollmentId] = useState<number>();
  const [view, setView] = useState<GuardianModule>('notas');
  const [term, setTerm] = useState('');
  const [month, setMonth] = useState('');
  const [revision, setRevision] = useState(0);
  const [firstView, setFirstView] = useState(true);
  const directory = usePortal<PortalDirectory>('?vista=inicio', revision);
  const students = directory?.data?.estudiantes ?? [];
  const student = students.find((s) => s.id === studentId) ?? students[0];
  const enrollment = student?.matriculas.find((m) => m.id === enrollmentId) ?? student?.matriculas[0];
  const allowed = (Object.keys(guardianLabels) as GuardianModule[]).filter((m) => student?.permisos[m]);
  const selectedModule = allowed.includes(view) ? view : allowed[0];
  const query = enrollment && selectedModule ? '?' + new URLSearchParams({
    matricula: String(enrollment.id), modulo: selectedModule, ...(selectedModule === 'asistencia' && month ? { mes: month } : {}),
  }) : null;
  const initial = directory?.data?.inicio;
  const initialData = firstView && initial && initial.matricula === enrollment?.id &&
    initial.modulo === selectedModule && !month ? initial.datos : undefined;
  const moduleResult = usePortal<ModuleData>(initialData ? null : query, revision);
  const result = initialData ? { data: initialData, error: undefined } : moduleResult;
  const error = directory?.error || result?.error;
  const printUrl = enrollment && selectedModule === 'notas' &&
    result?.data?.notas?.some((row) => !term || row.bimestre === Number(term))
    ? `/api/consulta-notas-pdf?matricula=${enrollment.id}${term ? `&bimestre=${term}` : ''}` : undefined;

  function resetFilters() { setFirstView(false); setTerm(''); setMonth(''); }
  function openNotice(notice: GuardianNotice) {
    const matching = students.find((s) => s.matriculas.some((m) => m.id === notice.matricula));
    if (matching && notice.matricula !== null) {
      setStudentId(matching.id); setEnrollmentId(notice.matricula); setView(notice.modulo); resetFilters();
    } else setRevision((r) => r + 1);
  }
  return <div className="mx-auto max-w-6xl space-y-6">
    <PageTitle title="Portal de apoderados" subtitle={[usuario?.nombre, usuario?.apellidos].filter(Boolean).join(' ')} icon={Users} />
    <GuardianNotices revision={revision} onOpen={openNotice} />
    <GuardianInstitutionalNotices />
    {error && <div role="alert" className="flex flex-wrap items-center gap-2 text-sm text-destructive">{error}
      <Button variant="outline" size="sm" onClick={() => setRevision((r) => r + 1)}>Actualizar consulta</Button>
    </div>}
    {!directory && <p role="status" className="text-sm text-muted-foreground">Cargando estudiantes…</p>}
    {directory?.data && !students.length && <p className="text-sm text-muted-foreground">No hay estudiantes con vínculo activo.</p>}
    {student && <>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1"><Label htmlFor="guardian-student">Estudiante</Label>
          <select id="guardian-student" className={selectClass} value={student.id}
            onChange={(e) => { setStudentId(Number(e.target.value)); setEnrollmentId(undefined); resetFilters(); }}>
            {students.map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
          </select>
        </div>
        <div className="space-y-1"><Label htmlFor="guardian-year">Año escolar</Label>
          <select id="guardian-year" className={selectClass} value={enrollment?.id ?? ''} disabled={!enrollment}
            onChange={(e) => { setEnrollmentId(Number(e.target.value)); resetFilters(); }}>
            {!enrollment && <option value="">Sin matrículas</option>}
            {student.matriculas.map((m) => <option key={m.id} value={m.id}>{m.anio} · {m.grado}° {m.seccion} {m.nivel}</option>)}
          </select>
        </div>
      </div>
      {enrollment && !allowed.length && <p className="text-sm text-muted-foreground">El vínculo no tiene módulos autorizados.</p>}
      {enrollment && selectedModule && <>
        <Tabs value={selectedModule} onValueChange={(v) => { setFirstView(false); setView(v as GuardianModule); }}>
          <TabsList className="h-auto flex-wrap justify-start">{allowed.map((m) => <TabsTrigger key={m} value={m}>{guardianLabels[m]}</TabsTrigger>)}</TabsList>
        </Tabs>
        {selectedModule === 'notas' && <div className="flex flex-wrap items-end gap-3">
          <div className="w-48 max-w-full space-y-1"><Label htmlFor="guardian-term">Bimestre</Label>
            <select id="guardian-term" className={selectClass} value={term} onChange={(e) => setTerm(e.target.value)}>
              <option value="">Todos</option>{[1, 2, 3, 4].map((b) => <option key={b} value={b}>Bimestre {b}</option>)}
            </select>
          </div>
          <PrintGradesButton href={printUrl} />
        </div>}
        {selectedModule === 'asistencia' && <div className="max-w-48 space-y-1"><Label htmlFor="guardian-month">Mes</Label>
            <select id="guardian-month" className={selectClass} value={month} onChange={(e) => { setFirstView(false); setMonth(e.target.value); }}>
            <option value="">Todos</option>{months.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
          </select>
        </div>}
        {!result && <p role="status" className="text-sm text-muted-foreground">Cargando {guardianLabels[selectedModule].toLowerCase()}…</p>}
        {result?.data && <ModulePanel module={selectedModule} data={result.data} term={term} />}
      </>}
    </>}
  </div>;
}

function Empty({ children }: { children: string }) {
  return <p className="border-y py-4 text-sm text-muted-foreground">{children}</p>;
}

function Headers({ labels }: { labels: string[] }) {
  return <TableHeader><TableRow>{labels.map((label) => <TableHead key={label}>{label}</TableHead>)}</TableRow></TableHeader>;
}

function ModulePanel({ module, data, term }: { module: GuardianModule; data: ModuleData; term: string }) {
  if (module === 'notas') {
    const rows = data.notas?.filter((r) => !term || r.bimestre === Number(term)) ?? [];
    return rows.length ? <Table>
      <Headers labels={['Área y capacidad', 'Bimestre', 'Nota', 'Conclusión descriptiva']} />
      <TableBody>{rows.map((r) => <TableRow key={r.id}>
        <TableCell className="min-w-44 font-medium">{r.area}<span className="block text-xs text-muted-foreground">{r.capacidad}</span></TableCell>
        <TableCell>{r.bimestre}</TableCell><TableCell><Badge variant="outline">{r.nota}</Badge></TableCell>
        <TableCell className="min-w-40 whitespace-pre-wrap break-words">{r.conclusion_desc ?? '—'}</TableCell>
      </TableRow>)}</TableBody>
    </Table> : <Empty>No hay calificaciones registradas para esta selección.</Empty>;
  }
  if (module === 'asistencia') {
    const rows = data.asistencia ?? [];
    return rows.length ? <Table>
      <Headers labels={['Fecha', 'Hora', 'Registro', 'Estado']} />
      <TableBody>{rows.map((r) => <TableRow key={r.id}>
        <TableCell>{r.fecha}</TableCell><TableCell>{r.estado === 'ausente' ? '—' : r.hora ?? '—'}</TableCell>
        <TableCell>{markLabels[r.tipo]}</TableCell><TableCell><Badge variant="outline">{attendanceLabels[r.estado]}</Badge></TableCell>
      </TableRow>)}</TableBody>
    </Table> : <Empty>No hay registros de asistencia para esta selección.</Empty>;
  }
  if (module === 'observaciones') {
    const rows = data.observaciones ?? [];
    return rows.length ? <ul className="divide-y">
      {rows.map((r) => <li key={r.id} className="space-y-2 py-4">
        <div className="flex flex-wrap items-center gap-2"><Badge variant="outline">{observationKinds[r.tipo as keyof typeof observationKinds] ?? r.tipo}</Badge>
          <span className="text-sm text-muted-foreground">{r.fecha}{r.bimestre ? ' · Bimestre ' + r.bimestre : ''}</span></div>
        <p className="whitespace-pre-wrap break-words text-sm">{r.contenido}</p>
      </li>)}
    </ul> : <Empty>No hay observaciones compartidas.</Empty>;
  }
  const fees = data.cuotas ?? [], payments = data.pagos ?? [];
  const cents = (n: string) => Math.round(Number(n) * 100);
  return <div className="space-y-6">
    <div className="flex flex-wrap gap-5 border-y py-3 text-sm">
      <span>Saldo pendiente: <strong>{money(fees.reduce((sum, f) => sum + cents(f.saldo), 0) / 100)}</strong></span>
      <span>Saldo vencido: <strong>{money(fees.reduce((sum, f) => sum + (f.vencida ? cents(f.saldo) : 0), 0) / 100)}</strong></span>
    </div>
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Cuotas</h2>
      {fees.length ? <Table>
        <Headers labels={['Concepto', 'Vencimiento', 'Importe', 'Abonado', 'Saldo', 'Estado']} />
        <TableBody>{fees.map((f) => <TableRow key={f.id}>
          <TableCell className="font-medium">{conceptLabel(f)}</TableCell><TableCell>{f.fecha_vencimiento}</TableCell>
          <TableCell>{money(f.monto_final)}</TableCell><TableCell>{money(f.abonado)}</TableCell><TableCell>{money(f.saldo)}</TableCell>
          <TableCell><Badge variant={f.vencida ? 'destructive' : 'outline'}>{f.vencida ? 'Vencida · ' : ''}{feeStates[f.estado]}</Badge></TableCell>
        </TableRow>)}</TableBody>
      </Table> : <Empty>No hay cuotas para este año.</Empty>}
    </section>
    <section className="space-y-3">
      <h2 className="text-lg font-semibold">Historial de pagos</h2>
      {payments.length ? <Table>
        <Headers labels={['Recibo', 'Fecha', 'Concepto', 'Medio', 'Importe', 'Estado']} />
        <TableBody>{payments.map((p) => <TableRow key={p.id}>
          <TableCell>{p.recibo_numero}</TableCell><TableCell>{p.fecha}</TableCell><TableCell>{conceptLabel(p)}</TableCell>
          <TableCell>{methods[p.metodo_pago]}</TableCell><TableCell>{money(p.monto_pagado)}</TableCell>
          <TableCell><Badge variant={p.anulado ? 'destructive' : 'outline'}>{p.anulado ? 'Anulado' : 'Registrado'}</Badge></TableCell>
        </TableRow>)}</TableBody>
      </Table> : <Empty>No hay pagos registrados.</Empty>}
    </section>
  </div>;
}
