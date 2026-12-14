import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { getConnection } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { academicId } from '@/lib/academico';
import { institutionalNotices, type CourseNotice, type TeacherNoticeBoard } from '@/lib/school-notices';

const fields = { title: z.string().trim().min(1).max(200), body: z.string().trim().min(1).max(5000) };
const create = z.object({ ...fields, courseId: academicId }).strict();
const edit = z.object({ ...fields, id: academicId }).strict();
const remove = z.object({ id: academicId }).strict();
const joins = `JOIN anio_escolar_config y ON y.anio=c.anio AND y.activo=1
  JOIN grados_secciones s ON s.id=c.id_grado_seccion AND s.activo=1 AND s.nivel IN ('primaria','secundaria')
  JOIN areas_curriculares a ON a.id=c.id_area AND a.activo=1`;
const scope = 'c.id_profesor=? AND c.activo=1';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (!['GET', 'POST', 'PUT', 'DELETE'].includes(req.method ?? '')) {
    res.setHeader('Allow', 'GET, POST, PUT, DELETE');
    return res.status(405).json({ error: 'Método no permitido.' });
  }
  let conn: PoolConnection | undefined;
  try {
    conn = await getConnection();
    const user = await getSessionUser(conn, req);
    if (!user) return res.status(401).json({ error: 'Sesión inválida o expirada.' });
    if (user.rol !== 'docente' || user.profile_id === null) return res.status(403).json({ error: 'Se requiere una sesión docente.' });
    if (req.method === 'GET') {
      const [courses] = await conn.execute<(RowDataPacket & TeacherNoticeBoard['courses'][number])[]>(`
        SELECT c.id,c.nombre,s.grado,s.seccion,s.nivel FROM cursos c ${joins} WHERE ${scope}
        ORDER BY s.nivel,s.grado,s.seccion,c.nombre,c.id
      `, [user.profile_id]);
      const [published] = await conn.execute<(RowDataPacket & CourseNotice)[]>(`
        SELECT n.id,n.id_curso,CONCAT(c.nombre,' · ',s.grado,'° ',s.seccion,' · ',s.nivel) AS curso,n.titulo,n.contenido,
          DATE_FORMAT(n.created_at,'%Y-%m-%dT%H:%i:%s') AS fecha
        FROM anuncios_cursos n JOIN cursos c ON c.id=n.id_curso ${joins}
        WHERE ${scope} AND n.id_autor=? ORDER BY n.created_at DESC,n.id DESC
      `, [user.profile_id, user.id]);
      const board: TeacherNoticeBoard = { courses, published, received: await institutionalNotices(conn, 'docentes') };
      return res.json(board);
    }
    if (req.method === 'POST') {
      const { courseId, title, body } = create.parse(req.body);
      const [result] = await conn.execute<ResultSetHeader>(`
        INSERT INTO anuncios_cursos (id_curso,id_autor,titulo,contenido)
        SELECT c.id,?,?,? FROM cursos c ${joins} WHERE ${scope} AND c.id=?
      `, [user.id, title, body, user.profile_id, courseId]);
      if (!result.affectedRows) return res.status(404).json({ error: 'Curso asignado no disponible.' });
      return res.status(201).json({ id: result.insertId });
    }
    const updates = req.method === 'PUT' ? edit.parse(req.body) : null;
    const id = updates?.id ?? remove.parse(req.body).id;
    const target = `anuncios_cursos n JOIN cursos c ON c.id=n.id_curso ${joins}`;
    const where = `WHERE ${scope} AND n.id_autor=? AND n.id=?`;
    const args = [user.profile_id, user.id, id];
    const [result] = updates
      ? await conn.execute<ResultSetHeader>(`UPDATE ${target} SET n.titulo=?,n.contenido=? ${where}`, [updates.title, updates.body, ...args])
      : await conn.execute<ResultSetHeader>(`DELETE n FROM ${target} ${where}`, args);
    if (!result.affectedRows) return res.status(404).json({ error: 'Anuncio no disponible.' });
    return res.json({ id });
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: 'Revise el curso, el título y el contenido del anuncio.' });
    const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
    console.error('Error en avisos docentes:', code ?? 'operación fallida');
    return res.status(500).json({ error: 'No se pudo completar la operación de avisos.' });
  } finally { conn?.release(); }
}
