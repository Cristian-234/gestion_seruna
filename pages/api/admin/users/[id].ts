import type { NextApiRequest, NextApiResponse } from 'next';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import type { RowDataPacket, PoolConnection } from 'mysql2/promise';
import { getConnection } from '@/lib/db';
import { requireAdmin } from '@/lib/session';

const editSchema = z.object({ nombre: z.string().trim().min(1).max(100), apellidos: z.string().trim().min(1).max(150), email: z.string().trim().email().max(150) });
const actionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('activate') }),
  z.object({ action: z.literal('deactivate') }),
  z.object({ action: z.literal('reset_password'), password: z.string().min(8).max(128) }),
]);
interface UserRow extends RowDataPacket { id: number; rol: 'admin' | 'docente' | 'estudiante' | 'apoderado'; activo: number; }
interface CountRow extends RowDataPacket { total: number; }

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const id = Number(req.query.id);
  if (!Number.isSafeInteger(id) || id < 1) return res.status(400).json({ error: 'ID inválido' });
  const conn = await getConnection();
  try {
    const admin = await requireAdmin(conn, req, res);
    if (!admin) return;
    const [targets] = await conn.execute<UserRow[]>('SELECT id, rol, activo FROM usuarios WHERE id = ? AND deleted_at IS NULL', [id]);
    if (!targets.length) return res.status(404).json({ error: 'Usuario no encontrado' });
    const target = targets[0];

    if (req.method === 'PUT') {
      const parsed = editSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: 'Datos inválidos' });
      await conn.beginTransaction();
      const data = parsed.data;
      await conn.execute('UPDATE usuarios SET nombre=?, apellidos=?, email=? WHERE id=? AND deleted_at IS NULL', [data.nombre, data.apellidos, data.email.toLowerCase(), id]);
      if (target.rol === 'estudiante') await conn.execute('UPDATE estudiantes SET nombre=?, apellido_paterno=?, apellido_materno=? WHERE id_usuario=? AND deleted_at IS NULL', [data.nombre, ...splitSurnames(data.apellidos), id]);
      if (target.rol === 'docente') await conn.execute('UPDATE profesores SET nombre=?, apellido_paterno=?, apellido_materno=? WHERE id_usuario=? AND deleted_at IS NULL', [data.nombre, ...splitSurnames(data.apellidos), id]);
      if (target.rol === 'apoderado') await conn.execute('UPDATE apoderados SET nombre=?, apellido_paterno=?, apellido_materno=? WHERE id_usuario=? AND deleted_at IS NULL', [data.nombre, ...splitSurnames(data.apellidos), id]);
      await audit(conn, admin.id, id, 'editar_usuario', `Datos de cuenta actualizados (${data.email.toLowerCase()})`);
      await conn.commit();
      return res.status(200).json({ ok: true });
    }

    if (req.method === 'PATCH') {
      const parsed = actionSchema.safeParse(req.body);
      if (!parsed.success) return res.status(400).json({ error: 'Acción o datos inválidos' });
      const action = parsed.data.action;
      if ((action === 'deactivate' || action === 'reset_password') && id === admin.id && action === 'deactivate') {
        return res.status(400).json({ error: 'No puedes desactivar tu propia cuenta' });
      }
      if (action === 'deactivate' && target.rol === 'admin' && Number(target.activo) === 1) {
        const [admins] = await conn.query<CountRow[]>('SELECT COUNT(*) AS total FROM usuarios WHERE rol=\'admin\' AND activo=1 AND deleted_at IS NULL');
        if (Number(admins[0].total) <= 1) return res.status(409).json({ error: 'No se puede desactivar al último administrador activo' });
      }
      await conn.beginTransaction();
      if (action === 'activate' || action === 'deactivate') {
        const active = action === 'activate' ? 1 : 0;
        await conn.execute('UPDATE usuarios SET activo=? WHERE id=? AND deleted_at IS NULL', [active, id]);
        if (target.rol === 'docente') await conn.execute('UPDATE profesores SET activo=? WHERE id_usuario=? AND deleted_at IS NULL', [active, id]);
        await audit(conn, admin.id, id, action === 'activate' ? 'activar_cuenta' : 'desactivar_cuenta', `Cuenta ${action === 'activate' ? 'activada' : 'desactivada'}`);
      } else {
        const passwordHash = await bcrypt.hash(parsed.data.password, 12);
        await conn.execute('UPDATE usuarios SET password_hash=? WHERE id=? AND deleted_at IS NULL', [passwordHash, id]);
        await audit(conn, admin.id, id, 'reset_password', 'Contraseña restablecida por administración');
      }
      await conn.commit();
      return res.status(200).json({ ok: true });
    }

    if (req.method === 'DELETE') {
      if (id === admin.id) return res.status(400).json({ error: 'No puedes dar de baja tu propia cuenta' });
      if (target.rol === 'admin' && Number(target.activo) === 1) {
        const [admins] = await conn.query<CountRow[]>('SELECT COUNT(*) AS total FROM usuarios WHERE rol=\'admin\' AND activo=1 AND deleted_at IS NULL');
        if (Number(admins[0].total) <= 1) return res.status(409).json({ error: 'No se puede dar de baja al último administrador activo' });
      }
      const motivo = typeof req.body?.motivo === 'string' ? req.body.motivo.trim().slice(0, 300) : 'Baja lógica desde el portal administrativo';
      await conn.beginTransaction();
      await conn.query('CALL sp_soft_delete_usuario(?, ?, ?)', [id, admin.id, motivo]);
      await conn.commit();
      return res.status(200).json({ ok: true });
    }
    res.setHeader('Allow', 'PUT, PATCH, DELETE');
    return res.status(405).json({ error: 'Método no permitido' });
  } catch (error: unknown) {
    await conn.rollback().catch(() => undefined);
    if (isDuplicateKey(error)) return res.status(409).json({ error: 'El correo ya está registrado' });
    console.error('Error modificando usuario:', error);
    return res.status(500).json({ error: 'No se pudo completar la operación' });
  } finally {
    conn.release();
  }
}

function isDuplicateKey(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ER_DUP_ENTRY';
}

function splitSurnames(value: string): [string, string] {
  const parts = value.trim().split(/\s+/);
  const paternal = parts.shift() ?? '';
  return [paternal, parts.join(' ') || paternal];
}

async function audit(conn: PoolConnection, adminId: number, userId: number, action: string, detail: string) {
  await conn.execute('INSERT INTO bitacora_usuarios (id_admin, id_usuario_obj, accion, detalle) VALUES (?, ?, ?, ?)', [adminId, userId, action, detail]);
}
