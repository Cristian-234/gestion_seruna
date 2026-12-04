'use client';

import { useCallback, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { KeyRound, Plus, Search, ShieldCheck, Trash2, UserRoundCog, X } from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';

const createSchema = z.object({
  nombre: z.string().trim().min(1).max(100), apellido_paterno: z.string().trim().min(1).max(100), apellido_materno: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(150), password: z.string().min(8).max(128), rol: z.enum(['admin','docente','estudiante','apoderado']),
  dni: z.string().trim(), fecha_nacimiento: z.string(), genero: z.enum(['M','F','Otro']),
}).superRefine((value, context) => {
  if (value.rol !== 'admin' && !value.dni) context.addIssue({ code: 'custom', path: ['dni'], message: 'El DNI es requerido.' });
  if (value.rol === 'estudiante' && !value.fecha_nacimiento) context.addIssue({ code: 'custom', path: ['fecha_nacimiento'], message: 'La fecha de nacimiento es requerida.' });
});
type CreateValues = z.infer<typeof createSchema>;
type User = { id: number; nombre: string; apellidos: string; email: string; rol: CreateValues['rol']; activo: number; dni: string | null; ultimo_login: string | null; created_at: string };
const roles: Record<User['rol'], string> = { admin: 'Administrador', docente: 'Docente', estudiante: 'Estudiante', apoderado: 'Apoderado' };

export default function UsersPage() {
  const { toast } = useToast();
  const [users, setUsers] = useState<User[]>([]);
  const [query, setQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const form = useForm<CreateValues>({ resolver: zodResolver(createSchema), defaultValues: { nombre: '', apellido_paterno: '', apellido_materno: '', email: '', password: '', rol: 'estudiante', dni: '', fecha_nacimiento: '', genero: 'M' } });
  const role = form.watch('rol');
  const refresh = useCallback(async () => {
    const response = await fetch('/api/admin/users'); const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    setUsers(data.users);
  }, []);
  useEffect(() => { refresh().catch((error) => toast({ title: 'No se cargaron los usuarios', description: error.message, variant: 'destructive' })); }, [refresh, toast]);

  const create = form.handleSubmit(async (values) => {
    setSubmitting(true);
    try {
      const response = await fetch('/api/admin/users', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(values) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error);
      await refresh(); form.reset(); setShowForm(false); toast({ title: 'Cuenta creada', description: 'El usuario y su perfil quedaron registrados.' });
    } catch (error) { toast({ title: 'No se creó la cuenta', description: error instanceof Error ? error.message : 'Error inesperado', variant: 'destructive' }); }
    finally { setSubmitting(false); }
  });

  const perform = async (user: User, action: string, payload?: object, method = 'PATCH') => {
    const response = await fetch(`/api/admin/users/${user.id}`, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload ?? { action }) });
    const data = await response.json(); if (!response.ok) throw new Error(data.error);
    await refresh();
  };
  const resetPassword = async (user: User) => {
    const password = window.prompt(`Nueva contraseña para ${user.nombre} ${user.apellidos} (mínimo 8 caracteres):`);
    if (password === null) return;
    try { await perform(user, 'reset_password', { action: 'reset_password', password }); toast({ title: 'Contraseña restablecida' }); }
    catch (error) { toast({ title: 'No se cambió la contraseña', description: error instanceof Error ? error.message : 'Error inesperado', variant: 'destructive' }); }
  };
  const toggle = async (user: User) => {
    const action = Number(user.activo) ? 'deactivate' : 'activate';
    if (action === 'deactivate' && !window.confirm(`¿Desactivar la cuenta de ${user.nombre} ${user.apellidos}?`)) return;
    try { await perform(user, action); toast({ title: action === 'activate' ? 'Cuenta activada' : 'Cuenta desactivada' }); }
    catch (error) { toast({ title: 'No se actualizó la cuenta', description: error instanceof Error ? error.message : 'Error inesperado', variant: 'destructive' }); }
  };
  const softDelete = async (user: User) => {
    if (!window.confirm(`Dar de baja a ${user.nombre} ${user.apellidos}. La información histórica se conservará.`)) return;
    try { await perform(user, 'delete', { motivo: 'Baja lógica desde la gestión de usuarios' }, 'DELETE'); toast({ title: 'Cuenta dada de baja' }); }
    catch (error) { toast({ title: 'No se pudo dar de baja', description: error instanceof Error ? error.message : 'Error inesperado', variant: 'destructive' }); }
  };
  const edit = async (user: User) => {
    const nombre = window.prompt('Nombre(s)', user.nombre); if (nombre === null) return;
    const apellidos = window.prompt('Apellidos', user.apellidos); if (apellidos === null) return;
    const email = window.prompt('Correo electrónico', user.email); if (email === null) return;
    try {
      const response = await fetch(`/api/admin/users/${user.id}`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ nombre, apellidos, email }) });
      const data = await response.json(); if (!response.ok) throw new Error(data.error);
      await refresh(); toast({ title: 'Datos de usuario actualizados' });
    } catch (error) { toast({ title: 'No se guardaron los cambios', description: error instanceof Error ? error.message : 'Error inesperado', variant: 'destructive' }); }
  };

  const visibleUsers = users.filter((user) => `${user.nombre} ${user.apellidos} ${user.email} ${user.dni ?? ''}`.toLowerCase().includes(query.toLowerCase()));
  return <div className="space-y-6">
    <PageTitle title="Usuarios" subtitle="Administra accesos, perfiles y recuperación de cuentas." icon={UserRoundCog} />
    <div className="flex flex-wrap justify-end gap-2"><Button onClick={() => setShowForm((value) => !value)}>{showForm ? <X className="mr-2 h-4 w-4" /> : <Plus className="mr-2 h-4 w-4" />}{showForm ? 'Cerrar formulario' : 'Nuevo usuario'}</Button></div>
    {showForm && <Card><CardHeader><CardTitle>Alta de cuenta</CardTitle></CardHeader><CardContent><form onSubmit={create} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <div className="space-y-2"><Label htmlFor="nombre">Nombres</Label><Input id="nombre" {...form.register('nombre')} /><p className="text-xs text-destructive">{form.formState.errors.nombre?.message}</p></div>
      <div className="space-y-2"><Label htmlFor="apellido_paterno">Apellido paterno</Label><Input id="apellido_paterno" {...form.register('apellido_paterno')} /></div>
      <div className="space-y-2"><Label htmlFor="apellido_materno">Apellido materno</Label><Input id="apellido_materno" {...form.register('apellido_materno')} /></div>
      <div className="space-y-2"><Label htmlFor="email">Correo electrónico</Label><Input id="email" type="email" autoComplete="email" {...form.register('email')} /><p className="text-xs text-destructive">{form.formState.errors.email?.message}</p></div>
      <div className="space-y-2"><Label htmlFor="password">Contraseña inicial</Label><Input id="password" type="password" autoComplete="new-password" {...form.register('password')} /><p className="text-xs text-destructive">{form.formState.errors.password?.message}</p></div>
      <div className="space-y-2"><Label>Rol</Label><Select value={role} onValueChange={(value) => form.setValue('rol', value as CreateValues['rol'])}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent>{Object.entries(roles).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div>
      {role !== 'admin' && <div className="space-y-2"><Label htmlFor="dni">DNI</Label><Input id="dni" maxLength={20} {...form.register('dni')} /><p className="text-xs text-destructive">{form.formState.errors.dni?.message}</p></div>}
      {role === 'estudiante' && <><div className="space-y-2"><Label htmlFor="fecha_nacimiento">Fecha de nacimiento</Label><Input id="fecha_nacimiento" type="date" {...form.register('fecha_nacimiento')} /></div><div className="space-y-2"><Label>Género</Label><Select value={form.watch('genero')} onValueChange={(value) => form.setValue('genero', value as CreateValues['genero'])}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="M">Masculino</SelectItem><SelectItem value="F">Femenino</SelectItem><SelectItem value="Otro">Otro</SelectItem></SelectContent></Select></div></>}
      <div className="sm:col-span-2 lg:col-span-3 flex justify-end"><Button type="submit" disabled={submitting}><Plus className="mr-2 h-4 w-4" />{submitting ? 'Creando…' : 'Crear cuenta'}</Button></div>
    </form></CardContent></Card>}
    <Card><CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between"><CardTitle>Directorio ({visibleUsers.length})</CardTitle><div className="relative w-full sm:max-w-xs"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input className="pl-9" placeholder="Buscar por nombre, DNI o correo" value={query} onChange={(event) => setQuery(event.target.value)} /></div></CardHeader><CardContent>
      <div className="overflow-x-auto"><table className="w-full min-w-[850px] text-sm"><thead><tr className="border-b text-left text-muted-foreground"><th className="p-3">Nombre</th><th className="p-3">Correo / DNI</th><th className="p-3">Rol</th><th className="p-3">Estado</th><th className="p-3 text-right">Acciones</th></tr></thead><tbody>
        {visibleUsers.map((user) => <tr key={user.id} className="border-b last:border-0"><td className="p-3 font-medium">{user.nombre} {user.apellidos}</td><td className="p-3"><span>{user.email}</span><span className="block text-xs text-muted-foreground">{user.dni ?? 'Sin DNI asociado'}</span></td><td className="p-3"><Badge variant="outline">{roles[user.rol]}</Badge></td><td className="p-3"><Badge variant={Number(user.activo) ? 'default' : 'secondary'}>{Number(user.activo) ? 'Activo' : 'Inactivo'}</Badge></td><td className="p-2 text-right whitespace-nowrap">
          <Button variant="ghost" size="icon" title="Editar datos" onClick={() => edit(user)}><UserRoundCog className="h-4 w-4" /></Button>
          <Button variant="ghost" size="icon" title="Restablecer contraseña" onClick={() => resetPassword(user)}><KeyRound className="h-4 w-4" /></Button>
          <Button variant="ghost" size="sm" onClick={() => toggle(user)}>{Number(user.activo) ? 'Desactivar' : 'Activar'}</Button>
          <Button variant="ghost" size="icon" title="Dar de baja" onClick={() => softDelete(user)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
        </td></tr>)}
        {visibleUsers.length === 0 && <tr><td className="p-6 text-center text-muted-foreground" colSpan={5}>No se encontraron usuarios.</td></tr>}
      </tbody></table></div>
      <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheck className="h-4 w-4" />Las acciones quedan registradas en la bitácora administrativa.</div>
    </CardContent></Card>
  </div>;
}
