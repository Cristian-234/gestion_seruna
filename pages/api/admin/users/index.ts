import type { NextApiRequest, NextApiResponse } from 'next';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { getConnection } from '@/lib/db';
import { requireAdmin } from '@/lib/session';

const userSchema = z.object({
  nombre: z.string().trim().min(1).max(100),
  apellido_paterno: z.string().trim().min(1).max(100),
  apellido_materno: z.string().trim().min(1).max(100),
  email: z.string().trim().email().max(150),
  password: z.string().min(8).max(128),
  rol: z.enum(['admin', 'docente', 'estudiante', 'apoderado']),
  dni: z.string().trim().optional(),
  fecha_nacimiento: z.string().optional(),
  genero: z.enum(['M', 'F', 'Otro']).optional(),
}).superRefine((value, context) => {
  if (value.rol !== 'admin' && !value.dni?.trim()) context.addIssue({ code: 'custom', path: ['dni'], message: 'El DNI es requerido para este perfil' });
  if (value.rol === 'estudiante' && !value.fecha_nacimiento) context.addIssue({ code: 'custom', path: ['fecha_nacimiento'], message: 'La fecha de nacimiento es requerida' });
});

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  try {
    const admin = await requireAdmin(conn, req, res);
    if (!admin) return;
    if (req.method === 'GET') {
      const [users] = await conn.query<RowDataPacket[]>(`
        SELECT u.id, u.nombre, u.apellidos, u.email, u.rol, u.avatar_url, u.activo, u.ultimo_login, u.created_at,
          CASE u.rol WHEN 'estudiante' THEN e.id WHEN 'docente' THEN p.id WHEN 'apoderado' THEN a.id ELSE NULL END AS profile_id,
          CASE u.rol WHEN 'estudiante' THEN e.dni WHEN 'docente' THEN p.dni WHEN 'apoderado' THEN a.dni ELSE NULL END AS dni
        FROM usuarios u
        LEFT JOIN estudiantes e ON e.id_usuario=u.id AND e.deleted_at IS NULL AND u.rol='estudiante'
        LEFT JOIN profesores p ON p.id_usuario=u.id AND p.deleted_at IS NULL AND u.rol='docente'
        LEFT JOIN apoderados a ON a.id_usuario=u.id AND a.deleted_at IS NULL AND u.rol='apoderado'
        WHERE u.deleted_at IS NULL ORDER BY u.apellidos, u.nombre
      `);
      return res.status(200).json({ users });
    }
    if (req.method !== 'POST') {
      res.setHeader('Allow', 'GET, POST');
      return res.status(405).json({ error: 'Método no permitido' });
    }

    const parsed = userSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Datos inválidos' });
    const data = parsed.data;
    await conn.beginTransaction();
    const passwordHash = await bcrypt.hash(data.password, 12);
    const [result] = await conn.execute<ResultSetHeader>(
      'INSERT INTO usuarios (nombre, apellidos, email, password_hash, rol, activo) VALUES (?, ?, ?, ?, ?, 1)',
      [data.nombre, `${data.apellido_paterno} ${data.apellido_materno}`.trim(), data.email.toLowerCase(), passwordHash, data.rol],
    );
    const userId = Number(result.insertId);
    const dni = data.dni?.trim() ?? '';
    if (data.rol === 'estudiante') {
      await conn.execute(
        `INSERT INTO estudiantes (id_usuario, dni, nombre, apellido_paterno, apellido_materno, fecha_nacimiento, genero)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [userId, dni, data.nombre, data.apellido_paterno, data.apellido_materno, data.fecha_nacimiento, data.genero ?? 'M'],
      );
    } else if (data.rol === 'docente') {
      await conn.execute(
        `INSERT INTO profesores (id_usuario, dni, nombre, apellido_paterno, apellido_materno)
         VALUES (?, ?, ?, ?, ?)`,
        [userId, dni, data.nombre, data.apellido_paterno, data.apellido_materno],
      );
    } else if (data.rol === 'apoderado') {
      await conn.execute(
        `INSERT INTO apoderados (id_usuario, dni, nombre, apellido_paterno, apellido_materno)
         VALUES (?, ?, ?, ?, ?)`,
        [userId, dni, data.nombre, data.apellido_paterno, data.apellido_materno],
      );
    }
    await conn.execute(
      "INSERT INTO bitacora_usuarios (id_admin, id_usuario_obj, accion, detalle) VALUES (?, ?, 'crear_usuario', ?)",
      [admin.id, userId, `Cuenta ${data.rol} creada (${data.email.toLowerCase()})`],
    );
    await conn.commit();
    return res.status(201).json({ id: userId });
  } catch (error: unknown) {
    await conn.rollback().catch(() => undefined);
    if (isDuplicateKey(error)) return res.status(409).json({ error: 'El correo o DNI ya está registrado' });
    console.error('Error administrando usuarios:', error);
    return res.status(500).json({ error: 'No se pudo completar la operación' });
  } finally {
    conn.release();
  }
}

function isDuplicateKey(error: unknown): boolean {
  return typeof error === 'object' && error !== null && 'code' in error && error.code === 'ER_DUP_ENTRY';
}
