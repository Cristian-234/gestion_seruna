import { createHmac, timingSafeEqual } from 'crypto';
import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';

export type UserRole = 'admin' | 'docente' | 'estudiante' | 'apoderado';

interface SessionFields {
  id: number;
  nombre: string;
  apellidos: string;
  email: string;
  rol: UserRole;
  avatar_url: string | null;
}

type UnnormalizedSessionUser = SessionFields & { profile_id: number | string | null };
export type SessionUserRow = RowDataPacket & UnnormalizedSessionUser;
export type SessionUser = SessionFields & { profile_id: number | null };

export function normalizeSessionUser(row: UnnormalizedSessionUser): SessionUser | null {
  if (row.rol === 'admin') return { ...row, profile_id: null };
  // MariaDB can return CASE expressions over profile IDs as strings.
  const raw = row.profile_id;
  const profileId = typeof raw === 'string' && /^\d+$/.test(raw) ? Number(raw) : raw;
  if (typeof profileId !== 'number' || !Number.isInteger(profileId) || profileId < 1 || profileId > 4294967295) return null;
  return { ...row, profile_id: profileId };
}

const cookieName = 'auth_token';

function secret() {
  const configured = process.env.AUTH_SECRET;
  if (configured) return configured;
  if (process.env.NODE_ENV === 'production') throw new Error('AUTH_SECRET no está configurado');
  return 'seruna-local-session-secret-change-before-deploying';
}

export function createSessionToken(userId: number) {
  const value = String(userId);
  const signature = createHmac('sha256', secret()).update(value).digest('hex');
  return `${value}.${signature}`;
}

export function readSessionUserId(req: Pick<NextApiRequest, 'cookies'>): number | null {
  const token = req.cookies[cookieName];
  if (!token) return null;
  const [value, signature, extra] = token.split('.');
  if (!value || !signature || extra || !/^\d+$/.test(value)) return null;
  try {
    const expected = createHmac('sha256', secret()).update(value).digest();
    const received = Buffer.from(signature, 'hex');
    if (received.length !== expected.length || !timingSafeEqual(received, expected)) return null;
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  } catch {
    return null;
  }
}

export async function getSessionUser(conn: PoolConnection, req: Pick<NextApiRequest, 'cookies'>) {
  const id = readSessionUserId(req);
  if (!id) return null;
  const [rows] = await conn.query<SessionUserRow[]>(`
    SELECT u.id, u.nombre, u.apellidos, u.email, u.rol, u.avatar_url,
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
    WHERE u.id = ? AND u.activo = 1 AND u.deleted_at IS NULL
    LIMIT 1
  `, [id]);
  return rows[0] ? normalizeSessionUser(rows[0]) : null;
}

export async function requireAdmin(
  conn: PoolConnection,
  req: NextApiRequest,
  res: NextApiResponse,
) {
  const user = await getSessionUser(conn, req);
  if (!user) {
    res.status(401).json({ error: 'Sesión inválida o expirada' });
    return null;
  }
  if (user.rol !== 'admin') {
    res.status(403).json({ error: 'Se requiere el rol administrador' });
    return null;
  }
  return user;
}

export function toPublicUser(user: SessionUser) {
  return {
    id: user.id,
    nombre: user.nombre,
    apellidos: user.apellidos,
    email: user.email,
    rol: user.rol,
    avatar_url: user.avatar_url,
    profileId: user.profile_id,
    // Transitional aliases used by screens that will be migrated in later phases.
    identificador: String(user.profile_id ?? user.id),
    primer_nombre: user.nombre,
    correo: user.email,
    url_avatar: user.avatar_url,
  };
}
