
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { RowDataPacket } from 'mysql2';

interface AnnouncementRequest {
    teacherId: string;
    title: string;
    body: string;
    sendTo: 'all' | 'class' | 'student';
    targetId: string; // Could be courseId or studentId or teacherId for 'all'
}

interface CourseAnnouncement extends RowDataPacket {
  id: string;
  titulo: string;
  contenido: string;
  fecha: Date;
  remitente: string;
}

interface GeneralAnnouncement extends RowDataPacket {
  id: string;
  titulo: string;
  contenido: string;
  fecha: Date;
  remitente: string;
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

        const [teacherDetails] = await conn.query<RowDataPacket[]>('SELECT primer_nombre, apellido FROM profesores WHERE id = ?', [queryTeacherId]);
        const teacherName = teacherDetails.length > 0 ? `${teacherDetails[0].primer_nombre} ${teacherDetails[0].apellido}`.trim() : 'Docente';
        
        // Get announcements for specific courses taught by the teacher
        const [courseAnnouncements] = await conn.query<CourseAnnouncement[]>(
            `SELECT a.id, a.titulo, a.contenido, a.fecha, c.nombre AS remitente 
             FROM anuncios_cursos a
             JOIN cursos c ON a.id_curso = c.id
             WHERE c.id_instructor = ? ORDER BY a.fecha DESC`,
            [queryTeacherId]
        );

        // Get general announcements sent by this teacher
        const [generalAnnouncements] = await conn.query<GeneralAnnouncement[]>(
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
        if (!teacherId || !title || !body || !sendTo || !targetId) {
          return res.status(400).json({ error: 'Faltan campos obligatorios.' });
        }

        await conn.beginTransaction();
        const [teacherNameResult] = await conn.query<RowDataPacket[]>('SELECT primer_nombre, apellido FROM profesores WHERE id = ?', [teacherId]);
        const postTeacherName = teacherNameResult.length > 0 ? `${teacherNameResult[0].primer_nombre} ${teacherNameResult[0].apellido}`.trim() : 'Docente';
        
        if (sendTo === 'class') {
          const announcementId = `ANUNCIO-${Date.now()}`;
          await conn.query(
            `INSERT INTO anuncios_cursos (id, id_curso, titulo, contenido, fecha) VALUES (?, ?, ?, ?, NOW())`,
            [announcementId, targetId, title, body]
          );
        } else {
          // This path handles 'all' and 'student'
          const [result] = await conn.query(
            `INSERT INTO comunicados (id, titulo, contenido, fecha, remitente, estado) VALUES (?, ?, ?, NOW(), ?, 'informativo')`,
            [`COM-${Date.now()}`, title, body, postTeacherName]
          );
          const comunicadoId = (result as any).insertId;
          let studentIds: string[] = [];

          if (sendTo === 'student') {
            studentIds.push(targetId);
          } else if (sendTo === 'all') { // All students of this teacher
            // In this case, targetId is the teacherId
            const [studentsResult] = await conn.query<RowDataPacket[]>(
              `SELECT DISTINCT ec.id_estudiante 
               FROM estudiantes_cursos ec
               JOIN cursos c ON ec.id_curso = c.id
               WHERE c.id_instructor = ?`,
              [targetId]
            );
            studentIds = studentsResult.map(row => row.id_estudiante);
          }

          // This part is for potential future use with user-specific notifications
          // but for now, the 'comunicado' is general.
          // To make it truly private, you would filter by a `destinatarios` table.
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
