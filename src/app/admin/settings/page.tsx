'use client';

import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Building, Save } from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';

const formSchema = z.object({
  razon_social: z.string().min(1).max(200), ruc: z.string().regex(/^\d{11}$/),
  codigo_modular: z.string().max(15), ugel: z.string().max(100), dre: z.string().max(100),
  nivel_educativo: z.string().min(1).max(150), direccion: z.string().min(1).max(300),
  distrito: z.string().max(100), provincia: z.string().max(100), departamento: z.string().max(100),
  telefono: z.string().max(20), email: z.union([z.string().email().max(150), z.literal('')]),
  sitio_web: z.string().max(200), logo_url: z.string().max(500), nombre_director: z.string().max(200),
  dni_director: z.string().max(12), firma_director_url: z.string().max(500), sello_url: z.string().max(500),
  resolucion_autorizacion: z.string().max(100),
});
type FormValues = z.infer<typeof formSchema>;

const fields: { name: keyof FormValues; label: string; required?: boolean }[] = [
  { name: 'razon_social', label: 'Razón social', required: true }, { name: 'ruc', label: 'RUC', required: true },
  { name: 'codigo_modular', label: 'Código modular' }, { name: 'ugel', label: 'UGEL' }, { name: 'dre', label: 'DRE' },
  { name: 'nivel_educativo', label: 'Niveles educativos', required: true }, { name: 'direccion', label: 'Dirección', required: true },
  { name: 'distrito', label: 'Distrito' }, { name: 'provincia', label: 'Provincia' }, { name: 'departamento', label: 'Departamento' },
  { name: 'telefono', label: 'Teléfono' }, { name: 'email', label: 'Correo institucional', required: true },
  { name: 'sitio_web', label: 'Sitio web' }, { name: 'logo_url', label: 'URL del logo' }, { name: 'nombre_director', label: 'Director(a)' },
  { name: 'dni_director', label: 'DNI del director(a)' }, { name: 'firma_director_url', label: 'URL de firma' },
  { name: 'sello_url', label: 'URL del sello' }, { name: 'resolucion_autorizacion', label: 'Resolución de autorización' },
];

export default function SettingsPage() {
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const form = useForm<FormValues>({ resolver: zodResolver(formSchema), defaultValues: Object.fromEntries(fields.map((field) => [field.name, ''])) as FormValues });

  useEffect(() => {
    fetch('/api/admin/school-config').then(async (response) => {
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      if (data.config) form.reset(Object.fromEntries(fields.map(({ name }) => [name, data.config[name] ?? ''])) as FormValues);
    }).catch((error) => toast({ title: 'No se cargó la configuración', description: error.message, variant: 'destructive' })).finally(() => setLoading(false));
  }, [form, toast]);

  const onSubmit = form.handleSubmit(async (values) => {
    setSaving(true);
    try {
      const response = await fetch('/api/admin/school-config', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value || null]))) });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      toast({ title: 'Cambios guardados', description: 'Se actualizó la ficha institucional.' });
    } catch (error) {
      toast({ title: 'No se pudo guardar', description: error instanceof Error ? error.message : 'Error inesperado', variant: 'destructive' });
    } finally { setSaving(false); }
  });

  return <div className="space-y-6">
    <PageTitle title="Institución" subtitle="Datos que aparecen en documentos y comunicaciones oficiales." icon={Building} />
    <Card><CardHeader><CardTitle>Ficha del colegio</CardTitle></CardHeader>
      <CardContent><form onSubmit={onSubmit} className="space-y-6">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {fields.map(({ name, label, required }) => <div className="space-y-2" key={name}>
            <Label htmlFor={name}>{label}{required ? ' *' : ''}</Label>
            <Input id={name} maxLength={name === 'ruc' ? 11 : undefined} {...form.register(name)} disabled={loading || saving} />
            {form.formState.errors[name] && <p className="text-sm text-destructive">Dato inválido.</p>}
          </div>)}
        </div>
        <div className="flex justify-end"><Button type="submit" disabled={loading || saving}><Save className="mr-2 h-4 w-4" />{saving ? 'Guardando…' : 'Guardar cambios'}</Button></div>
      </form></CardContent>
    </Card>
  </div>;
}
