'use client';

import { useCallback, useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { GraduationCap, Hourglass, KeyRound, Plus, Search, ShieldCheck, Trash2, UserRoundCog, X } from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/hooks/use-toast';
import { useConfirmation } from '@/components/common/ConfirmationProvider';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';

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

export function UsersDirectory({ teachersOnly = false }: { teachersOnly?: boolean }) {
  const { toast } = useToast();
  const confirmAction = useConfirmation();
  const [users, setUsers] = useState<User[]>([]);
  const [query, setQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [accountDialog, setAccountDialog] = useState<{ mode: 'password' | 'edit'; user: User }>();
  const [accountBusy, setAccountBusy] = useState(false);
  const [accountError, setAccountError] = useState('');
  const form = useForm<CreateValues>({ resolver: zodResolver(createSchema), defaultValues: { nombre: '', apellido_paterno: '', apellido_materno: '', email: '', password: '', rol: teachersOnly ? 'docente' : 'estudiante', dni: '', fecha_nacimiento: '', genero: 'M' } });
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
      form.reset();
      setShowForm(false);
      toast({ title: teachersOnly ? 'Docente registrado' : 'Cuenta creada', description: 'El usuario y su perfil quedaron registrados.' });
      await refresh().catch(() => toast({ title: 'No se pudo actualizar el directorio', description: 'Recarga la página para ver la cuenta creada.', variant: 'destructive' }));
    } catch (error) { toast({ title: 'No se creó la cuenta', description: error instanceof Error ? error.message : 'Error inesperado', variant: 'destructive' }); }
    finally { setSubmitting(false); }
  });

  const perform = async (user: User, action: string, payload?: object, method = 'PATCH') => {
    const response = await fetch(`/api/admin/users/${user.id}`, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload ?? { action }) });
    const data = await response.json(); if (!response.ok) throw new Error(data.error);
    await refresh();
  };
  const toggle = async (user: User) => {
    const action = Number(user.activo) ? 'deactivate' : 'activate';
    if (action === 'deactivate' && !await confirmAction({ title: 'Desactivar cuenta', description: `${user.nombre} ${user.apellidos} no podrá iniciar sesión.`,
      confirmText: 'Desactivar', variant: 'destructive' })) return;
    try { await perform(user, action); toast({ title: action === 'activate' ? 'Cuenta activada' : 'Cuenta desactivada' }); }
    catch (error) { toast({ title: 'No se actualizó la cuenta', description: error instanceof Error ? error.message : 'Error inesperado', variant: 'destructive' }); }
  };
  const softDelete = async (user: User) => {
    if (!await confirmAction({ title: 'Dar de baja', description: `La cuenta de ${user.nombre} ${user.apellidos} se dará de baja. Se conservará su historial.`,
      confirmText: 'Dar de baja', variant: 'destructive' })) return;
    try { await perform(user, 'delete', { motivo: 'Baja lógica desde la gestión de usuarios' }, 'DELETE'); toast({ title: 'Cuenta dada de baja' }); }
    catch (error) { toast({ title: 'No se pudo dar de baja', description: error instanceof Error ? error.message : 'Error inesperado', variant: 'destructive' }); }
  };
  const openAccount = (mode: 'password' | 'edit', user: User) => { setAccountError(''); setAccountDialog({ mode, user }); };
  const saveAccount = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!accountDialog || accountBusy) return;
    const fields = new FormData(event.currentTarget);
    const { mode, user } = accountDialog;
    const password = String(fields.get('password') ?? '');
    if (mode === 'password' && password !== fields.get('repeat')) {
      setAccountError('Las contraseñas no coinciden.');
      return;
    }
    setAccountError('');
    setAccountBusy(true);
    try {
      if (mode === 'password') {
        await perform(user, 'reset_password', { action: 'reset_password', password });
      } else {
        await perform(user, 'edit', { nombre: fields.get('nombre'), apellidos: fields.get('apellidos'), email: fields.get('email') }, 'PUT');
      }
      setAccountDialog(undefined);
      toast({ title: mode === 'password' ? 'Contraseña restablecida' : 'Datos de usuario actualizados' });
    } catch (error) { setAccountError(error instanceof Error ? error.message : 'No se guardaron los cambios.'); }
    finally { setAccountBusy(false); }
  };

  const visibleUsers = users.filter((user) => (!teachersOnly || user.rol === 'docente') &&
    `${user.nombre} ${user.apellidos} ${user.email} ${user.dni ?? ''}`.toLowerCase().includes(query.trim().toLowerCase()));
  return <div className="space-y-6">
    <PageTitle title={teachersOnly ? 'Docentes' : 'Usuarios'} icon={teachersOnly ? GraduationCap : UserRoundCog}
      subtitle={teachersOnly ? undefined : 'Administra accesos, perfiles y recuperación de cuentas.'} />
    <div className="flex flex-wrap justify-end gap-2">
      {teachersOnly && <Button asChild variant="outline"><Link href="/admin/docentes/licencias">
        <Hourglass className="mr-2 h-4 w-4" aria-hidden="true" /> Licencias
      </Link></Button>}
      <Button aria-expanded={showForm} disabled={submitting} onClick={() => setShowForm((value) => !value)}>{showForm ? <X className="mr-2 h-4 w-4" /> : <Plus className="mr-2 h-4 w-4" />}{showForm ? 'Cerrar formulario' : teachersOnly ? 'Nuevo docente' : 'Nuevo usuario'}</Button>
    </div>
    {showForm && <Card><CardHeader><CardTitle>{teachersOnly ? 'Alta docente' : 'Alta de cuenta'}</CardTitle></CardHeader><CardContent><form onSubmit={create} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <div className="space-y-2"><Label htmlFor="nombre">Nombres</Label><Input id="nombre" {...form.register('nombre')} /><p className="text-xs text-destructive">{form.formState.errors.nombre?.message}</p></div>
      <div className="space-y-2"><Label htmlFor="apellido_paterno">Apellido paterno</Label><Input id="apellido_paterno" {...form.register('apellido_paterno')} /></div>
      <div className="space-y-2"><Label htmlFor="apellido_materno">Apellido materno</Label><Input id="apellido_materno" {...form.register('apellido_materno')} /></div>
      <div className="space-y-2"><Label htmlFor="email">Correo electrónico</Label><Input id="email" type="email" autoComplete="email" {...form.register('email')} /><p className="text-xs text-destructive">{form.formState.errors.email?.message}</p></div>
      <div className="space-y-2"><Label htmlFor="password">Contraseña inicial</Label><Input id="password" type="password" autoComplete="new-password" {...form.register('password')} /><p className="text-xs text-destructive">{form.formState.errors.password?.message}</p></div>
      {!teachersOnly && <div className="space-y-2"><Label htmlFor="new-user-role">Rol</Label><Select value={role} onValueChange={(value) => form.setValue('rol', value as CreateValues['rol'])}><SelectTrigger id="new-user-role"><SelectValue /></SelectTrigger><SelectContent>{Object.entries(roles).map(([value, label]) => <SelectItem key={value} value={value}>{label}</SelectItem>)}</SelectContent></Select></div>}
      {role !== 'admin' && <div className="space-y-2"><Label htmlFor="dni">DNI</Label><Input id="dni" maxLength={20} {...form.register('dni')} /><p className="text-xs text-destructive">{form.formState.errors.dni?.message}</p></div>}
      {role === 'estudiante' && <><div className="space-y-2"><Label htmlFor="fecha_nacimiento">Fecha de nacimiento</Label><Input id="fecha_nacimiento" type="date" {...form.register('fecha_nacimiento')} /></div><div className="space-y-2"><Label>Género</Label><Select value={form.watch('genero')} onValueChange={(value) => form.setValue('genero', value as CreateValues['genero'])}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="M">Masculino</SelectItem><SelectItem value="F">Femenino</SelectItem><SelectItem value="Otro">Otro</SelectItem></SelectContent></Select></div></>}
      <div className="sm:col-span-2 lg:col-span-3 flex justify-end"><Button type="submit" disabled={submitting}><Plus className="mr-2 h-4 w-4" />{submitting ? 'Guardando…' : teachersOnly ? 'Registrar docente' : 'Crear cuenta'}</Button></div>
    </form></CardContent></Card>}
    <Card><CardHeader className="gap-3 sm:flex-row sm:items-center sm:justify-between"><CardTitle>Directorio ({visibleUsers.length})</CardTitle><div className="relative w-full sm:max-w-xs"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" /><Input className="pl-9" aria-label={teachersOnly ? 'Buscar docente' : 'Buscar usuario'} placeholder="Buscar por nombre, DNI o correo" value={query} onChange={(event) => setQuery(event.target.value)} /></div></CardHeader><CardContent>
      <div className="overflow-x-auto"><table className={teachersOnly ? 'w-full min-w-[25rem] text-sm' : 'w-full min-w-[850px] text-sm'}><thead><tr className="border-b text-left text-muted-foreground"><th className="p-3">Nombre</th><th className="p-3">Correo / DNI</th>{!teachersOnly && <th className="p-3">Rol</th>}<th className="p-3">Estado</th>{!teachersOnly && <th className="p-3 text-right">Acciones</th>}</tr></thead><tbody>
        {visibleUsers.map((user) => <tr key={user.id} className="border-b last:border-0"><td className="p-3 font-medium">{user.nombre} {user.apellidos}</td><td className="p-3"><span className="break-all">{user.email}</span><span className="block text-xs text-muted-foreground">{user.dni ?? 'Sin DNI asociado'}</span></td>{!teachersOnly && <td className="p-3"><Badge variant="outline">{roles[user.rol]}</Badge></td>}<td className="p-3"><Badge variant={Number(user.activo) ? 'default' : 'secondary'}>{Number(user.activo) ? 'Activo' : 'Inactivo'}</Badge></td>{!teachersOnly && <td className="p-2 text-right whitespace-nowrap">
          <Button variant="ghost" size="icon" title="Editar datos" aria-label="Editar datos" onClick={() => openAccount('edit', user)}><UserRoundCog className="h-4 w-4" /></Button>
          <Button variant="ghost" size="icon" title="Restablecer contraseña" aria-label="Restablecer contraseña" onClick={() => openAccount('password', user)}><KeyRound className="h-4 w-4" /></Button>
          <Button variant="ghost" size="sm" onClick={() => toggle(user)}>{Number(user.activo) ? 'Desactivar' : 'Activar'}</Button>
          <Button variant="ghost" size="icon" title="Dar de baja" onClick={() => softDelete(user)}><Trash2 className="h-4 w-4 text-destructive" /></Button>
        </td>}</tr>)}
        {visibleUsers.length === 0 && <tr><td className="p-6 text-center text-muted-foreground" colSpan={teachersOnly ? 3 : 5}>{teachersOnly ? 'No se encontraron docentes.' : 'No se encontraron usuarios.'}</td></tr>}
      </tbody></table></div>
      {!teachersOnly && <div className="mt-4 flex items-center gap-2 text-xs text-muted-foreground"><ShieldCheck className="h-4 w-4" />Las acciones quedan registradas en la bitácora administrativa.</div>}
    </CardContent></Card>
    <Dialog open={!!accountDialog} onOpenChange={(open) => { if (!open && !accountBusy) setAccountDialog(undefined); }}>
      {accountDialog && <DialogContent>
        <DialogHeader>
          <DialogTitle>{accountDialog.mode === 'password' ? 'Restablecer contraseña' : 'Editar datos de la cuenta'}</DialogTitle>
          <DialogDescription className="break-words">{accountDialog.user.nombre} {accountDialog.user.apellidos} · {accountDialog.user.email}</DialogDescription>
        </DialogHeader>
        <form onSubmit={saveAccount} className="space-y-4">
          <fieldset disabled={accountBusy} className="space-y-3">
            {accountDialog.mode === 'password' ? <>
              <div className="space-y-1.5"><Label htmlFor="account-password">Nueva contraseña</Label><Input id="account-password" name="password" type="password" minLength={8} maxLength={128} autoComplete="new-password" required /></div>
              <div className="space-y-1.5"><Label htmlFor="account-repeat">Confirmar contraseña</Label><Input id="account-repeat" name="repeat" type="password" minLength={8} maxLength={128} autoComplete="new-password" required /></div>
            </> : <>
              <div className="space-y-1.5"><Label htmlFor="account-name">Nombres</Label><Input id="account-name" name="nombre" defaultValue={accountDialog.user.nombre} maxLength={100} required /></div>
              <div className="space-y-1.5"><Label htmlFor="account-last">Apellidos</Label><Input id="account-last" name="apellidos" defaultValue={accountDialog.user.apellidos} maxLength={150} required /></div>
              <div className="space-y-1.5"><Label htmlFor="account-email">Correo electrónico</Label><Input id="account-email" name="email" type="email" defaultValue={accountDialog.user.email} maxLength={150} required /></div>
            </>}
          </fieldset>
          {accountError && <p role="alert" className="text-sm text-destructive">{accountError}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" disabled={accountBusy} onClick={() => setAccountDialog(undefined)}>Cancelar</Button>
            <Button type="submit" disabled={accountBusy}>{accountBusy ? 'Guardando…' : accountDialog.mode === 'password' ? 'Cambiar contraseña' : 'Guardar cambios'}</Button>
          </DialogFooter>
        </form>
      </DialogContent>}
    </Dialog>
  </div>;
}
