import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { getConnection } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import type { CardGroup, MarkType } from '@/lib/asistencia-qr';

const marksQuery: Record<CardGroup, string> = {
  docente: "FROM asistencia_docentes WHERE id_profesor=? AND fecha=?",
  estudiante: "FROM registros_asistencia WHERE id_estudiante=? AND fecha=? AND tipo IN ('entrada','salida')",
};

export async function personalQrAttendance(req: NextApiRequest, res: NextApiResponse, role: CardGroup) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Método no permitido.' });
  }
  let conn: PoolConnection | undefined;
  try {
    conn = await getConnection();
    const user = await getSessionUser(conn, req);
    if (!user) return res.status(401).json({ error: 'Sesión inválida o expirada.' });
    if (user.rol !== role || user.profile_id === null) {
      return res.status(403).json({ error: 'No tienes acceso a esta consulta de asistencia.' });
    }

    const [[clock]] = await conn.query<(RowDataPacket & { hoy: string })[]>(
      "SELECT DATE_FORMAT(UTC_TIMESTAMP()-INTERVAL 5 HOUR,'%Y-%m-%d') AS hoy");
    const date = z.string().date().safeParse(req.query.fecha ?? clock.hoy);
    if (!date.success || date.data > clock.hoy || date.data < '1000-01-01') {
      return res.status(400).json({ error: 'Seleccione una fecha válida que no sea posterior a hoy.' });
    }
    const [marks] = await conn.execute<(RowDataPacket & { tipo: MarkType; hora: string })[]>(`
      SELECT tipo,DATE_FORMAT(hora_marcacion,'%H:%i:%s') AS hora
      ${marksQuery[role]}
      AND hora_marcacion IS NOT NULL AND (id_token_qr IS NOT NULL OR id_registro_manual IS NOT NULL)
      ORDER BY hora_marcacion,id
    `, [user.profile_id, date.data]);
    return res.json({ fecha: date.data, hoy: clock.hoy, marks });
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
    console.error('Error al consultar la asistencia personal:', role, code ?? 'operación fallida');
    return res.status(500).json({ error: 'No se pudo consultar tu asistencia.' });
  } finally { conn?.release(); }
}
