'use client';

import { useConfirmation } from '@/components/common/ConfirmationProvider';

import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus, School, UserRoundPen, X } from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';

const schema = z.object({ nivel: z.enum(['primaria', 'secundaria']), grado: z.coerce.number().int().min(1).max(6), seccion: z.string().min(1).max(2).transform((value) => value.toUpperCase()), turno: z.enum(['mañana', 'tarde', 'noche']), capacidad_max: z.coerce.number().int().min(1).max(255), activo: z.boolean() }).superRefine((value, context) => {
  if (value.nivel === 'secundaria' && value.grado > 5) context.addIssue({ code: 'custom', path: ['grado'], message: 'Secundaria comprende cinco grados.' });
});
type Values = z.infer<typeof schema>;
type Section = Values & { id: number };

export default function SectionsPage() {
  const confirmAction = useConfirmation();
  const { toast } = useToast();
  const [sections, setSections] = useState<Section[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const form = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { nivel: 'primaria', grado: 1, seccion: 'A', turno: 'mañana', capacidad_max: 30, activo: true } });
  const refresh = useCallback(async () => {
    const response = await fetch('/api/admin/sections'); const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    setSections(data.sections);
  }, []);
  useEffect(() => { refresh().catch((error) => toast({ title: 'No se cargaron las secciones', description: error.message, variant: 'destructive' })); }, [refresh, toast]);

  const save = form.handleSubmit(async (value) => {
    try {
      const response = await fetch(editing ? `/api/admin/sections?id=${editing}` : '/api/admin/sections', { method: editing ? 'PUT' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(value) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error);
      await refresh(); setShowForm(false); setEditing(null); form.reset();
      toast({ title: editing ? 'Sección actualizada' : 'Sección creada' });
    } catch (error) { toast({ title: 'No se guardó la sección', description: error instanceof Error ? error.message : 'Error inesperado', variant: 'destructive' }); }
  });

  const edit = (section: Section) => { setEditing(section.id); setShowForm(true); form.reset({ ...section, grado: Number(section.grado), capacidad_max: Number(section.capacidad_max), activo: Boolean(Number(section.activo)) }); };
  const toggle = async (section: Section) => {
    if (Number(section.activo)) {
      if (!await confirmAction({ title: 'Desactivar sección', description: 'Se conservarán sus matrículas y su historial.',
        confirmText: 'Desactivar', variant: 'destructive' })) return;
      const response = await fetch(`/api/admin/sections?id=${section.id}`, { method: 'DELETE' }); const data = await response.json();
      if (!response.ok) toast({ title: 'No se pudo desactivar', description: data.error, variant: 'destructive' });
      else await refresh();
    } else edit({ ...section, activo: true });
  };

  return <div className="space-y-6">
    <PageTitle title="Grados y secciones" subtitle="Organiza las aulas, turnos y vacantes de primaria y secundaria." icon={School} />
    <div className="flex justify-end"><Button onClick={() => { form.reset(); setEditing(null); setShowForm((value) => !value); }}>{showForm ? <X className="mr-2 h-4 w-4" /> : <Plus className="mr-2 h-4 w-4" />}{showForm ? 'Cerrar' : 'Nueva sección'}</Button></div>
    {showForm && <Card><CardHeader><CardTitle>{editing ? 'Editar sección' : 'Crear sección'}</CardTitle></CardHeader><CardContent><form onSubmit={save} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <div className="space-y-2"><Label>Nivel</Label><Select value={form.watch('nivel')} onValueChange={(value) => form.setValue('nivel', value as Values['nivel'])}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="primaria">Primaria</SelectItem><SelectItem value="secundaria">Secundaria</SelectItem></SelectContent></Select></div>
      <div className="space-y-2"><Label htmlFor="grado">Grado</Label><Input id="grado" type="number" min="1" max={form.watch('nivel') === 'primaria' ? 6 : 5} {...form.register('grado')} /><p className="text-xs text-destructive">{form.formState.errors.grado?.message}</p></div>
      <div className="space-y-2"><Label htmlFor="seccion">Sección</Label><Input id="seccion" maxLength={2} {...form.register('seccion')} /></div>
      <div className="space-y-2"><Label>Turno</Label><Select value={form.watch('turno')} onValueChange={(value) => form.setValue('turno', value as Values['turno'])}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{(['mañana','tarde','noche'] as const).map((shift) => <SelectItem key={shift} value={shift}>{shift}</SelectItem>)}</SelectContent></Select></div>
      <div className="space-y-2"><Label htmlFor="capacidad_max">Capacidad (estudiantes)</Label><Input id="capacidad_max" type="number" min="1" max="255" {...form.register('capacidad_max')} /></div>
      {editing && <div className="flex items-center gap-2 pt-7"><input type="checkbox" id="activo" {...form.register('activo')} /><Label htmlFor="activo">Sección activa</Label></div>}
      <div className="sm:col-span-2 lg:col-span-3 flex justify-end"><Button type="submit"><UserRoundPen className="mr-2 h-4 w-4" />{editing ? 'Guardar cambios' : 'Crear sección'}</Button></div>
    </form></CardContent></Card>}
    <Card><CardHeader><CardTitle>Secciones registradas ({sections.length})</CardTitle></CardHeader><CardContent>
      <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="p-3">Nivel</th><th className="p-3">Grado</th><th className="p-3">Sección</th><th className="p-3">Turno</th><th className="p-3">Capacidad</th><th className="p-3">Estado</th><th className="p-3 text-right">Acciones</th></tr></thead><tbody>
        {sections.map((section) => <tr key={section.id} className="border-b last:border-0"><td className="p-3 capitalize">{section.nivel}</td><td className="p-3">{section.grado}°</td><td className="p-3">{section.seccion}</td><td className="p-3 capitalize">{section.turno}</td><td className="p-3">{section.capacidad_max}</td><td className="p-3"><Badge variant={Number(section.activo) ? 'default' : 'secondary'}>{Number(section.activo) ? 'Activa' : 'Inactiva'}</Badge></td><td className="p-3 text-right"><Button variant="ghost" size="sm" onClick={() => edit(section)}>Editar</Button><Button variant="ghost" size="sm" onClick={() => toggle(section)}>{Number(section.activo) ? 'Desactivar' : 'Reactivar'}</Button></td></tr>)}
      </tbody></table></div>
    </CardContent></Card>
  </div>;
}
