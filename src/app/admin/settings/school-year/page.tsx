'use client';

import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { CalendarDays, Plus, Save, X } from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';

const money = z.coerce.number().min(0);
const schema = z.object({
  anio: z.coerce.number().int().min(2000).max(2155),
  monto_cuota_ingreso_inicial: money, monto_matricula_inicial: money, monto_pension_inicial: money,
  monto_cuota_ingreso_primaria: money, monto_matricula_primaria: money, monto_pension_primaria: money,
  monto_cuota_ingreso_secundaria: money, monto_matricula_secundaria: money, monto_pension_secundaria: money,
  dias_mora: z.coerce.number().int().min(0).max(255), porcentaje_mora: z.coerce.number().min(0).max(999.99),
  fecha_inicio_anio: z.string().min(10), fecha_fin_anio: z.string().min(10), activo: z.boolean(),
}).superRefine((value, context) => {
  for (const level of ['inicial', 'primaria', 'secundaria'] as const) {
    if (value[`monto_matricula_${level}`] > value[`monto_pension_${level}`]) context.addIssue({ code: 'custom', path: [`monto_matricula_${level}`], message: 'La matrícula debe ser igual o menor a la pensión.' });
  }
  if (value.fecha_fin_anio < value.fecha_inicio_anio) context.addIssue({ code: 'custom', path: ['fecha_fin_anio'], message: 'La fecha de fin debe ser posterior al inicio.' });
});
type Values = z.infer<typeof schema>;
type YearRow = Values & { id: number };
const defaults: Values = { anio: new Date().getFullYear(), monto_cuota_ingreso_inicial: 0, monto_matricula_inicial: 0, monto_pension_inicial: 0, monto_cuota_ingreso_primaria: 0, monto_matricula_primaria: 0, monto_pension_primaria: 0, monto_cuota_ingreso_secundaria: 0, monto_matricula_secundaria: 0, monto_pension_secundaria: 0, dias_mora: 5, porcentaje_mora: 0, fecha_inicio_anio: '', fecha_fin_anio: '', activo: false };
const levelLabels = { inicial: 'Inicial (referencial)', primaria: 'Primaria', secundaria: 'Secundaria' } as const;

export default function SchoolYearPage() {
  const { toast } = useToast();
  const [years, setYears] = useState<YearRow[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [creating, setCreating] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: defaults });

  const loadValues = useCallback((row: YearRow) => form.reset({
    anio: Number(row.anio), monto_cuota_ingreso_inicial: Number(row.monto_cuota_ingreso_inicial), monto_matricula_inicial: Number(row.monto_matricula_inicial), monto_pension_inicial: Number(row.monto_pension_inicial),
    monto_cuota_ingreso_primaria: Number(row.monto_cuota_ingreso_primaria), monto_matricula_primaria: Number(row.monto_matricula_primaria), monto_pension_primaria: Number(row.monto_pension_primaria),
    monto_cuota_ingreso_secundaria: Number(row.monto_cuota_ingreso_secundaria), monto_matricula_secundaria: Number(row.monto_matricula_secundaria), monto_pension_secundaria: Number(row.monto_pension_secundaria),
    dias_mora: Number(row.dias_mora), porcentaje_mora: Number(row.porcentaje_mora), fecha_inicio_anio: dateInputValue(row.fecha_inicio_anio), fecha_fin_anio: dateInputValue(row.fecha_fin_anio), activo: Boolean(Number(row.activo)),
  }), [form]);

  useEffect(() => {
    fetch('/api/admin/school-year').then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      const rows = data.years as YearRow[];
      setYears(rows);
      const selected = rows.find((row) => Number(row.activo) === 1) ?? rows[0];
      if (selected) { setSelectedId(String(selected.id)); loadValues(selected); }
    }).catch((error) => toast({ title: 'No se cargaron los años escolares', description: error.message, variant: 'destructive' })).finally(() => setLoading(false));
  }, [form, loadValues, toast]);

  const onSubmit = form.handleSubmit(async (values) => {
    setSaving(true);
    try {
      const response = await fetch(creating ? '/api/admin/school-year' : `/api/admin/school-year?id=${selectedId}`, { method: creating ? 'POST' : 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      toast({ title: creating ? 'Año escolar creado' : 'Año escolar actualizado', description: values.activo ? 'Quedó como el único año activo.' : 'Cambios guardados.' });
      const refreshed = await fetch('/api/admin/school-year').then((result) => result.json());
      setYears(refreshed.years);
      const newId = creating ? String(data.id) : selectedId;
      setSelectedId(newId);
      setCreating(false);
      const savedYear = refreshed.years.find((row: YearRow) => String(row.id) === newId);
      if (savedYear) loadValues(savedYear);
    } catch (error) { toast({ title: 'No se pudo guardar', description: error instanceof Error ? error.message : 'Error inesperado', variant: 'destructive' }); }
    finally { setSaving(false); }
  });

  const amountField = (name: keyof Values, label: string, step = '0.01') => <div className="space-y-2" key={name}><Label htmlFor={name}>{label}</Label><Input id={name} type="number" min="0" step={step} {...form.register(name)} disabled={loading || saving} /><p className="text-xs text-destructive">{form.formState.errors[name]?.message as string | undefined}</p></div>;

  return <div className="space-y-6">
    <PageTitle title="Año escolar" subtitle="Calendario lectivo, pensiones y matrícula por nivel." icon={CalendarDays} />
    <div className="flex justify-end"><Button variant="outline" onClick={() => {
      if (creating) {
        setCreating(false);
        const current = years.find((row) => String(row.id) === selectedId) ?? years[0];
        if (current) { setSelectedId(String(current.id)); loadValues(current); }
        else form.reset(defaults);
        return;
      }
      const previous = years.find((row) => String(row.id) === selectedId) ?? years[0];
      if (previous) form.reset({ ...form.getValues(), anio: Number(previous.anio) + 1, fecha_inicio_anio: '', fecha_fin_anio: '', activo: false });
      else form.reset({ ...defaults, anio: new Date().getFullYear() + 1 });
      setSelectedId(''); setCreating(true);
    }}>{creating ? <X className="mr-2 h-4 w-4" /> : <Plus className="mr-2 h-4 w-4" />}{creating ? 'Cancelar' : 'Nuevo año escolar'}</Button></div>
    <Card><CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between"><CardTitle>{creating ? 'Nueva configuración anual' : 'Configuración anual'}</CardTitle>
      {!creating && <Select value={selectedId} onValueChange={(value) => { setSelectedId(value); const row = years.find((item) => String(item.id) === value); if (row) loadValues(row); }}>
        <SelectTrigger className="w-full sm:w-56"><SelectValue placeholder="Seleccionar año" /></SelectTrigger>
        <SelectContent>{years.map((year) => <SelectItem key={year.id} value={String(year.id)}>{year.anio}{Number(year.activo) === 1 ? ' · Activo' : ''}</SelectItem>)}</SelectContent>
      </Select>}
    </CardHeader><CardContent><form onSubmit={onSubmit} className="space-y-7">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{amountField('anio', 'Año', '1')}
        <div className="space-y-2"><Label htmlFor="fecha_inicio_anio">Inicio de clases</Label><Input id="fecha_inicio_anio" type="date" {...form.register('fecha_inicio_anio')} /></div>
        <div className="space-y-2"><Label htmlFor="fecha_fin_anio">Fin de clases</Label><Input id="fecha_fin_anio" type="date" {...form.register('fecha_fin_anio')} /></div>
        <div className="flex items-center gap-3 pt-7"><Switch checked={form.watch('activo')} onCheckedChange={(checked) => form.setValue('activo', checked)} /><Label>Año activo</Label></div>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">{(['primaria', 'secundaria'] as const).map((level) => <section key={level} className="space-y-3 border-t pt-4">
        <h3 className="font-medium">{levelLabels[level]}</h3><div className="grid gap-3">
          {amountField(`monto_cuota_ingreso_${level}` as keyof Values, 'Cuota de ingreso')}
          {amountField(`monto_matricula_${level}` as keyof Values, 'Matrícula')}
          {amountField(`monto_pension_${level}` as keyof Values, 'Pensión mensual')}
        </div>
        {form.formState.errors[`monto_matricula_${level}` as keyof Values] && <p className="text-sm text-destructive">La matrícula no puede superar la pensión.</p>}
      </section>)}</div>
      <div className="grid gap-4 sm:grid-cols-2"><div className="space-y-2"><Label htmlFor="dias_mora">Días de gracia antes de aplicar intereses</Label><Input id="dias_mora" type="number" min="0" step="1" {...form.register('dias_mora')} /></div><div className="space-y-2"><Label htmlFor="porcentaje_mora">Tasa moratoria anual (%)</Label><Input id="porcentaje_mora" type="number" min="0" step="0.01" {...form.register('porcentaje_mora')} /></div></div>
      <div className="flex justify-end"><Button type="submit" disabled={loading || saving || (!selectedId && !creating)}><Save className="mr-2 h-4 w-4" />{saving ? 'Guardando…' : creating ? 'Crear año escolar' : 'Guardar año escolar'}</Button></div>
    </form></CardContent></Card>
  </div>;
}

function dateInputValue(value: unknown) {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}
