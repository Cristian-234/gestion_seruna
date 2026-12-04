'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { AlertCircle, ArrowUpRight, GraduationCap, RefreshCw, School, Users, Wallet } from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { PageTitle } from '@/components/common/PageTitle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { money } from '@/lib/treasury';
import type { DashboardData, DashboardGrades, DashboardLevel, DashboardResponse } from '@/lib/admin-dashboard';

const months = Array.from({ length: 12 }, (_, i) =>
  new Intl.DateTimeFormat('es-PE', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, i, 1))));
const numbers = new Intl.NumberFormat('es-PE', { maximumFractionDigits: 1 });
const per = (part: number, total: number) => total ? numbers.format(part / total * 100) + ' %' : '—';
const pen = (cents: number) => money(cents / 100);
const levels = { primaria: 'Primaria', secundaria: 'Secundaria' };
const selectStyle = 'h-9 w-full rounded-md border border-input bg-background px-2.5 text-sm capitalize';
const totalGrades = (r: DashboardGrades) => r.ad + r.a + r.b + r.c;
const gradeKinds = [
  { key: 'ad', label: 'AD', color: 'bg-emerald-700' },
  { key: 'a', label: 'A', color: 'bg-sky-600' },
  { key: 'b', label: 'B', color: 'bg-amber-500' },
  { key: 'c', label: 'C', color: 'bg-rose-600' },
] as const;

export default function AdminDashboardPage() {
  const [year, setYear] = useState('');
  const [level, setLevel] = useState<DashboardLevel>('todos');
  const [month, setMonth] = useState('');
  const [term, setTerm] = useState('0');
  const [refresh, setRefresh] = useState(0);
  const [result, setResult] = useState<{ key: string; data?: DashboardResponse; error?: string }>();
  const params = new URLSearchParams({ nivel: level, bimestre: term, ...(year && { anio: year }), ...(month && { mes: month }) });
  const query = params.toString();
  const key = query + '#' + refresh;
  const current = result?.key === key ? result : undefined;
  const data = current?.data?.filtros ? current.data : undefined;
  const years = result?.data?.anios ?? [];
  const defaultMonth = data?.filtros.mes ?? result?.data?.filtros?.mes;

  useEffect(() => {
    const abort = new AbortController();
    fetch('/api/admin/dashboard-kpi?' + query, { cache: 'no-store', signal: abort.signal }).then(async (response) => {
      const body = await response.json();
      if (!response.ok) throw new Error(body.error ?? 'No se pudieron cargar los indicadores.');
      if (!abort.signal.aborted) setResult({ key, data: body });
    }).catch((error: Error) => { if (!abort.signal.aborted) setResult((previous) => ({ key, data: previous?.data, error: error.message })); });
    return () => abort.abort();
  }, [query, key]);

  return <div className="min-w-0 space-y-6">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <PageTitle title="Resumen escolar" subtitle={current?.data ? 'Al ' + current.data.fechaCorte.split('-').reverse().join('/') : undefined} />
      <Button variant="outline" size="icon" title="Actualizar indicadores" aria-label="Actualizar indicadores"
        onClick={() => setRefresh((r) => r + 1)}><RefreshCw className="h-4 w-4" /></Button>
    </div>
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
      <div className="min-w-0 space-y-1.5"><Label htmlFor="kpi-year">Año escolar</Label>
        <select id="kpi-year" className={selectStyle} value={year || result?.data?.filtros?.anio || ''} disabled={!years.length}
          onChange={(event) => { setYear(event.target.value); setMonth(''); }}>
          {!years.length && <option value="">Sin años</option>}
          {years.map((y) => <option key={y.anio} value={y.anio}>{y.anio}{y.activo ? ' · Activo' : ''}</option>)}
        </select></div>
      <div className="min-w-0 space-y-1.5"><Label htmlFor="kpi-level">Nivel</Label>
        <select id="kpi-level" className={selectStyle} value={level} onChange={(event) => setLevel(event.target.value as DashboardLevel)}>
          <option value="todos">Todos</option><option value="primaria">Primaria</option><option value="secundaria">Secundaria</option>
        </select></div>
      <div className="min-w-0 space-y-1.5"><Label htmlFor="kpi-month">Mes de cobros</Label>
        <select id="kpi-month" className={selectStyle} value={month || defaultMonth || ''} onChange={(event) => setMonth(event.target.value)}>
          {!month && !defaultMonth && <option value="">Seleccionar</option>}
          {months.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
        </select></div>
      <div className="min-w-0 space-y-1.5"><Label htmlFor="kpi-term">Bimestre de notas</Label>
        <select id="kpi-term" className={selectStyle} value={term} onChange={(event) => setTerm(event.target.value)}>
          <option value="0">Todos</option>{[1, 2, 3, 4].map((b) => <option key={b} value={b}>Bimestre {b}</option>)}
        </select></div>
    </div>
    {!current && <p role="status" className="text-sm text-muted-foreground">Cargando indicadores…</p>}
    {current?.error && <p role="alert" className="text-sm text-destructive">{current.error}</p>}
    {current?.data && !current.data.filtros && <p className="text-sm text-muted-foreground">No hay años escolares configurados. <Link className="underline" href="/admin/settings/school-year">Configurar año escolar</Link></p>}
    {!current?.error && data && <Overview data={data} />}
  </div>;
}

function Overview({ data }: { data: DashboardData }) {
  const { matricula, secciones, cobros, morosidad, rendimiento, filtros } = data;
  const capacity = secciones.reduce((sum, s) => sum + s.capacidad, 0);
  const occupied = secciones.reduce((sum, s) => sum + s.ocupadas, 0);
  const available = secciones.reduce((sum, s) => sum + (s.activa ? Math.max(0, s.capacidad - s.ocupadas) : 0), 0);
  const gradeTotals = rendimiento.reduce((a, r) => ({ ad: a.ad + r.ad, a: a.a + r.a, b: a.b + r.b, c: a.c + r.c }), { ad: 0, a: 0, b: 0, c: 0 });
  const total = totalGrades(gradeTotals);
  const cash = cobros.serie[filtros.mes - 1].centimos;
  const series = cobros.serie.map((r) => ({ mes: months[r.mes - 1].slice(0, 3), soles: r.centimos / 100 }));
  const kpis = [
    { label: 'Matrículas activas', value: numbers.format(matricula.activas), detail: `${matricula.total} registradas en el año`, icon: Users },
    { label: 'Ocupación de aulas', value: per(occupied, capacity), detail: `${available} vacantes en secciones activas`, icon: School },
    { label: 'Cobrado en caja', value: pen(cash), detail: months[filtros.mes - 1] + ' · ' + filtros.anio, icon: Wallet },
    { label: 'Saldo vencido', value: pen(morosidad.saldo), detail: `${morosidad.estudiantes} estudiantes · ${morosidad.cuotas} cuotas`, icon: AlertCircle },
    { label: 'Logro esperado o destacado', value: per(gradeTotals.ad + gradeTotals.a, total), detail: `${total} notas por capacidad`, icon: GraduationCap },
  ];
  return <>
    <dl className="grid gap-2 sm:grid-cols-2 xl:grid-cols-5">
      {kpis.map(({ label, value, detail, icon: Icon }) => <div key={label} className="min-w-0 rounded-md border bg-card p-3">
        <dt className="flex items-start gap-2 text-xs font-semibold text-muted-foreground">
          <Icon className="h-4 w-4 shrink-0 text-primary" />{label}
        </dt>
        <dd className="mt-2 break-words text-xl font-semibold tabular-nums">{value}</dd>
        <dd className="mt-1 text-xs text-muted-foreground">{detail}</dd>
      </div>)}
    </dl>
    <div className="grid min-w-0 gap-6 xl:grid-cols-2">
      <section className="min-w-0 space-y-3 border-t pt-4">
        <SectionHeading title="Matrícula y ocupación" href="/admin/matriculas" action="Matrículas" />
        <dl className="grid grid-cols-2 gap-2 text-sm sm:grid-cols-4">
          {[['Nuevos', matricula.nuevas], ['Traslados de ingreso', matricula.traslados], ['Retiros y salidas', matricula.salidas], ['Concluidas', matricula.concluidas]].map(([label, count]) =>
            <div key={label} className="min-w-0 border-l pl-2"><dt className="text-xs text-muted-foreground">{label}</dt><dd className="font-semibold tabular-nums">{count}</dd></div>)}
        </dl>
        <p className="text-xs text-muted-foreground">Aforo configurado hoy. Incluye matrículas activas y concluidas.</p>
        {secciones.length ? <div className="max-h-80 overflow-y-auto"><Table>
          <TableHeader><TableRow>{['Sección', 'Aforo', 'Ocupadas', 'Vacantes'].map((label) => <TableHead key={label}>{label}</TableHead>)}</TableRow></TableHeader>
          <TableBody>{secciones.map((s) => <TableRow key={s.id}>
            <TableCell className="min-w-36"><span className="font-medium">{s.grado}° {s.seccion} · {levels[s.nivel]}</span>
              <span className="block text-xs capitalize text-muted-foreground">{s.activa ? s.turno : 'Inactiva'}</span></TableCell>
            <TableCell>{s.capacidad}</TableCell><TableCell>{s.ocupadas}</TableCell>
            <TableCell>{s.ocupadas > s.capacidad ? <Badge variant="destructive">Sobreaforo</Badge> : s.activa ? s.capacidad - s.ocupadas : '—'}</TableCell>
          </TableRow>)}</TableBody>
        </Table></div> : <Empty>No hay secciones para este nivel.</Empty>}
      </section>
      <section className="min-w-0 space-y-3 border-t pt-4">
        <SectionHeading title="Cobros" href="/admin/tesoreria" action="Tesorería" />
        <h3 className="text-sm font-medium">Pensiones de <span className="capitalize">{months[filtros.mes - 1]}</span></h3>
        <dl className="grid grid-cols-3 gap-2 text-sm">
          {[['Programado', cobros.pension.programado], ['Abonado a la fecha', cobros.pension.abonado], ['Saldo', cobros.pension.saldo]].map(([label, cents]) =>
            <div className="min-w-0 border-l pl-2" key={label}><dt className="text-xs text-muted-foreground">{label}</dt>
              <dd className="break-words font-semibold tabular-nums">{pen(Number(cents))}</dd></div>)}
        </dl>
        <h3 className="pt-2 text-sm font-medium">Cobros por fecha de pago</h3>
        {series.some((r) => r.soles > 0) ? <div className="h-52 w-full" aria-label="Gráfico de cobros mensuales">
          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
            <BarChart data={series} margin={{ left: 0, right: 8, top: 4, bottom: 0 }}>
              <CartesianGrid vertical={false} stroke="hsl(var(--border))" />
              <XAxis dataKey="mes" tickLine={false} fontSize={10} interval="preserveStartEnd" />
              <YAxis width={33} tickLine={false} fontSize={10} tickFormatter={(v: number) => v >= 1000 ? `${v / 1000}k` : String(v)} />
              <Tooltip formatter={(v: number) => [money(v), 'Cobrado']}
                contentStyle={{ background: 'hsl(var(--popover))', color: 'hsl(var(--popover-foreground))', borderColor: 'hsl(var(--border))' }} />
              <Bar dataKey="soles" fill="hsl(var(--primary))" radius={[3, 3, 0, 0]} isAnimationActive={false} />
            </BarChart>
          </ResponsiveContainer>
        </div> : <Empty>No hay cobros registrados para este año y nivel.</Empty>}
        <p className="text-xs text-muted-foreground">La mora muestra saldos de matrículas activas con cuotas vencidas al día de hoy.</p>
      </section>
    </div>
    <section className="min-w-0 space-y-3 border-t pt-4">
      <SectionHeading title="Rendimiento académico" href="/admin/academico" action="Académico" />
      {total ? <>
        <div className="flex h-2 overflow-hidden rounded" aria-hidden>
          {gradeKinds.map(({ key, color }) => <div className={color} style={{ width: gradeTotals[key] / total * 100 + '%' }} key={key} />)}
        </div>
        <dl className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
          {gradeKinds.map(({ key, label, color }) => <div key={key} className="flex items-center gap-1.5">
            <span className={`h-2 w-2 rounded-sm ${color}`} aria-hidden /><dt>{label}</dt><dd className="text-muted-foreground">{gradeTotals[key]}</dd>
          </div>)}
        </dl>
        <Table><TableHeader><TableRow>{['Área y nivel', 'AD', 'A', 'B', 'C', 'A o AD'].map((label) => <TableHead key={label}>{label}</TableHead>)}</TableRow></TableHeader>
          <TableBody>{rendimiento.map((r) => <TableRow key={r.nivel + ':' + r.id}>
            <TableCell className="min-w-36 font-medium">{r.area}<span className="block text-xs text-muted-foreground">{levels[r.nivel]}</span></TableCell>
            <TableCell>{r.ad}</TableCell><TableCell>{r.a}</TableCell><TableCell>{r.b}</TableCell><TableCell>{r.c}</TableCell>
            <TableCell className="whitespace-nowrap">{per(r.ad + r.a, totalGrades(r))}</TableCell>
          </TableRow>)}</TableBody></Table>
      </> : <Empty>No hay calificaciones registradas para estos filtros.</Empty>}
    </section>
  </>;
}

function SectionHeading({ title, href, action }: { title: string; href: string; action: string }) {
  return <div className="flex flex-wrap items-center justify-between gap-2">
    <h2 className="text-base font-semibold">{title}</h2>
    <Button variant="ghost" size="sm" asChild><Link href={href}>{action}<ArrowUpRight className="ml-1 h-3.5 w-3.5" /></Link></Button>
  </div>;
}

function Empty({ children }: { children: string }) {
  return <p className="border-y py-3 text-sm text-muted-foreground">{children}</p>;
}
