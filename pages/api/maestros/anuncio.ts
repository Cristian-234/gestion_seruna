
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { RowDataPacket } from 'mysql2';

interface AnnouncementRequest {
    teacherId: string;
    title: string;
    body: string;
    sendTo: 'all' | 'class' | 'student';
    targetId: string; // Could be courseId or studentId
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  try {
    switch (req.method) {
      case 'GET':
        const { teacherId: queryTeacherId } = req.query;
        if (!queryTeacherId || typeof queryTeacherId !== 'string') {
          return res.status(400).json({ error: 'ID del profesor es requerido.' });
        }

        const [teacherDetails] = await conn.query<RowDataPacket[]>('SELECT nombre FROM profesores WHERE id = ?', [queryTeacherId]);
        const teacherName = teacherDetails[0]?.nombre || 'Docente';
        
        // Get announcements for specific courses taught by the teacher
        const [courseAnnouncements] = await conn.query<RowDataPacket[]>(
            `SELECT a.id, a.titulo, a.contenido, a.fecha, c.nombre AS remitente 
             FROM anuncios_cursos a
             JOIN cursos c ON a.id_curso = c.id
             WHERE c.id_instructor = ? ORDER BY a.fecha DESC`,
            [queryTeacherId]
        );

        // Get general announcements sent by this teacher
        const [generalAnnouncements] = await conn.query<RowDataPacket[]>(
            `SELECT id, titulo, contenido, fecha, remitente 
             FROM comunicados 
             WHERE remitente = ? ORDER BY fecha DESC`,
            [teacherName]
        );

        const allAnnouncements = [
            ...courseAnnouncements.map(a => ({ ...a, tipo: 'Anuncio de Curso' })),
            ...generalAnnouncements.map(a => ({ ...a, tipo: 'Comunicado General' }))
        ].sort((a, b) => new Date(b.fecha).getTime() - new Date(a.fecha).getTime());

        res.status(200).json(allAnnouncements);
        break;

      case 'POST':
        const { teacherId, title, body, sendTo, targetId } = req.body as AnnouncementRequest;
        if (!teacherId || !title || !body || !sendTo || (sendTo !== 'all' && !targetId)) {
          return res.status(400).json({ error: 'Faltan campos obligatorios.' });
        }

        await conn.beginTransaction();
        const [teacherNameResult] = await conn.query<RowDataPacket[]>('SELECT nombre FROM profesores WHERE id = ?', [teacherId]);
        const postTeacherName = teacherNameResult[0]?.nombre || 'Docente';
        
        if (sendTo === 'class') {
          await conn.query(
            `INSERT INTO anuncios_cursos (id_curso, titulo, contenido, fecha) VALUES (?, ?, ?, NOW())`,
            [targetId, title, body]
          );
        } else {
          const [result] = await conn.query(
            `INSERT INTO comunicados (titulo, contenido, fecha, remitente, estado) VALUES (?, ?, NOW(), ?, 'informativo')`,
            [title, body, postTeacherName]
          );
          const comunicadoId = (result as any).insertId;
          let studentIds: string[] = [];

          if (sendTo === 'student') {
            studentIds.push(targetId);
          } else if (sendTo === 'all') {
            const [studentsResult] = await conn.query<RowDataPacket[]>(
              `SELECT DISTINCT ec.id_estudiante 
               FROM estudiantes_cursos ec
               JOIN cursos c ON ec.id_curso = c.id
               WHERE c.id_instructor = ?`,
              [teacherId]
            );
            studentIds = studentsResult.map(row => row.id_estudiante);
          }

          if (studentIds.length > 0) {
            const [userRows] = await conn.query<RowDataPacket[]>(
              `SELECT id FROM usuarios WHERE identificador IN (?) AND rol = 'estudiante'`,
              [studentIds]
            );
            const userIds = userRows.map(row => row.id);
            if (userIds.length > 0) {
              const values = userIds.map(userId => [comunicadoId, userId]);
              await conn.query(
                `INSERT INTO destinatarios_comunicados (id_comunicado, id_usuario) VALUES ?`,
                [values]
              );
            }
          }
        }
        
        await conn.commit();
        res.status(201).json({ mensaje: 'Anuncio enviado exitosamente.' });
        break;

      default:
        res.setHeader('Allow', ['GET', 'POST']);
        res.status(405).json({ error: `Método ${req.method} no permitido` });
    }
  } catch (error) {
    if (conn) await conn.rollback();
    console.error('Error en API de anuncios:', error);
    res.status(500).json({ error: 'Error interno del servidor.', details: (error as Error).message });
  } finally {
    if (conn) conn.release();
  }
}
