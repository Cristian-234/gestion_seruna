import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { academicId } from '@/lib/academico';
import { getConnection } from '@/lib/db';
import { noticeInput, type InstitutionalNotice } from '@/lib/institutional-notice-admin';
import { requireAdmin } from '@/lib/session';

const projection = `SELECT c.id,c.titulo,c.contenido,c.publico_objetivo,c.activo,
  DATE_FORMAT(c.fecha_pub,'%Y-%m-%dT%H:%i:%s') AS fecha_pub,DATE_FORMAT(c.fecha_exp,'%Y-%m-%d') AS fecha_exp,
  CONCAT_WS(' ',u.nombre,u.apellidos) AS autor,
  CASE WHEN c.activo=0 THEN 'no_publicado' WHEN c.fecha_exp<NOW() THEN 'vencido'
    WHEN c.fecha_pub>NOW() OR c.fecha_pub IS NULL THEN 'programado' ELSE 'publicado' END AS estado
  FROM comunicados c JOIN usuarios u ON u.id=c.id_autor`;

export async function manageInstitutionalNotices(req: NextApiRequest, res: NextApiResponse, single: boolean) {
  res.setHeader('Cache-Control', 'private, no-store');
  const methods = single ? ['GET', 'PUT', 'DELETE'] : ['GET', 'POST'];
  if (!methods.includes(req.method ?? '')) {
    res.setHeader('Allow', methods.join(', '));
    return res.status(405).json({ error: 'Método no permitido.' });
  }
  let conn: PoolConnection | undefined;
  try {
    conn = await getConnection();
    const admin = await requireAdmin(conn, req, res);
    if (!admin) return;
    const id = single ? academicId.parse(typeof req.query.id === 'string' && /^\d+$/.test(req.query.id) ? Number(req.query.id) : undefined) : null;
    if (req.method === 'GET') {
      const [rows] = await conn.execute<(RowDataPacket & InstitutionalNotice)[]>(id === null
        ? `${projection} ORDER BY COALESCE(c.fecha_pub,c.created_at) DESC,c.id DESC` : `${projection} WHERE c.id=?`,
      id === null ? [] : [id]);
      if (id === null) return res.json(rows);
      return rows[0] ? res.json(rows[0]) : res.status(404).json({ error: 'Aviso no encontrado.' });
    }
    if (req.method === 'DELETE') {
      const [result] = await conn.execute<ResultSetHeader>('UPDATE comunicados SET activo=0 WHERE id=?', [id]);
      return result.affectedRows ? res.json({ id }) : res.status(404).json({ error: 'Aviso no encontrado.' });
    }
    const input = noticeInput.parse(req.body);
    if (input.activo && input.fecha_exp) {
      const [[clock]] = await conn.query<RowDataPacket[]>("SELECT DATE_FORMAT(CURRENT_DATE(),'%Y-%m-%d') AS hoy");
      if (input.fecha_exp < clock.hoy) return res.status(400).json({ error: 'La fecha de vigencia no puede ser anterior a hoy al publicar.' });
    }
    const expiry = input.fecha_exp === null ? null : `${input.fecha_exp} 23:59:59`;
    const values = [input.titulo, input.contenido, input.publico_objetivo, expiry, +input.activo];
    if (id === null) {
      const [result] = await conn.execute<ResultSetHeader>(`
        INSERT INTO comunicados (titulo,contenido,publico_objetivo,fecha_exp,activo,id_autor,fecha_pub)
        VALUES (?,?,?,?,?,?,NOW())
      `, [...values, admin.id]);
      return res.status(201).json({ id: result.insertId });
    }
    const [result] = await conn.execute<ResultSetHeader>(`
      UPDATE comunicados SET fecha_pub=IF(?=1 AND (activo=0 OR fecha_pub IS NULL),NOW(),fecha_pub),
        titulo=?,contenido=?,publico_objetivo=?,fecha_exp=?,activo=?
      WHERE id=?
    `, [+input.activo, ...values, id]);
    return result.affectedRows ? res.json({ id }) : res.status(404).json({ error: 'Aviso no encontrado.' });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.issues[0]?.message ?? 'Aviso inválido.' });
    const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
    console.error('Error en comunicados institucionales:', code ?? 'operación fallida');
    return res.status(500).json({ error: 'No se pudo completar la operación de avisos.' });
  } finally { conn?.release(); }
}
