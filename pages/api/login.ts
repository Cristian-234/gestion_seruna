import type { NextApiRequest, NextApiResponse } from 'next';
import { serialize } from 'cookie';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { getConnection } from '@/lib/db';
import { createSessionToken, normalizeSessionUser, toPublicUser, type SessionUserRow } from '@/lib/session';

const credentialsSchema = z.object({
  email: z.string().email().max(150).optional(),
  password: z.string().min(1).max(200).optional(),
  correo: z.string().email().max(150).optional(),
  contrasena: z.string().min(1).max(200).optional(),
}).refine((value) => Boolean(value.email || value.correo) && Boolean(value.password || value.contrasena));

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const parsed = credentialsSchema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ error: 'Correo o contraseña inválidos' });
  const email = (parsed.data.email ?? parsed.data.correo ?? '').trim().toLowerCase();
  const password = parsed.data.password ?? parsed.data.contrasena ?? '';
  const conn = await getConnection();

  try {
    const [rows] = await conn.query<(SessionUserRow & { password_hash: string })[]>(`
      SELECT u.id, u.nombre, u.apellidos, u.email, u.password_hash, u.rol, u.avatar_url,
        CASE u.rol
          WHEN 'estudiante' THEN e.id
          WHEN 'docente' THEN p.id
          WHEN 'apoderado' THEN a.id
          ELSE NULL
        END AS profile_id
      FROM usuarios u
      LEFT JOIN estudiantes e ON e.id_usuario = u.id AND e.deleted_at IS NULL AND u.rol = 'estudiante'
      LEFT JOIN profesores p ON p.id_usuario = u.id AND p.deleted_at IS NULL AND p.activo = 1 AND u.rol = 'docente'
      LEFT JOIN apoderados a ON a.id_usuario = u.id AND a.deleted_at IS NULL AND u.rol = 'apoderado'
      WHERE u.email = ? AND u.activo = 1 AND u.deleted_at IS NULL
      LIMIT 1
    `, [email]);
    const row = rows[0];
    if (!row || !(await bcrypt.compare(password, row.password_hash))) {
      return res.status(401).json({ error: 'Credenciales inválidas' });
    }
    const user = normalizeSessionUser(row);
    if (!user) {
      return res.status(401).json({ error: 'La cuenta no tiene un perfil escolar activo' });
    }

    await conn.query('UPDATE usuarios SET ultimo_login = NOW() WHERE id = ? AND activo = 1 AND deleted_at IS NULL', [row.id]);
    const cookie = serialize('auth_token', createSessionToken(row.id), {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 12,
      path: '/',
    });
    res.setHeader('Set-Cookie', cookie);
    return res.status(200).json({ mensaje: 'Login exitoso', usuario: toPublicUser(user) });
  } catch (error) {
    console.error('Error al iniciar sesión:', error);
    return res.status(500).json({ error: 'No se pudo iniciar sesión' });
  } finally {
    conn.release();
  }
}
