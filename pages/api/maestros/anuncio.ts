
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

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
            ...courseAnnouncements.map(a => ({ ...a, tipo: 'Anuncio de Curso' as const })),
            ...generalAnnouncements.map(a => ({ ...a, tipo: 'Comunicado General' as const }))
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
          const comunicadoId = `COM-${Date.now()}`;
          await conn.query(
            `INSERT INTO comunicados (id, titulo, contenido, fecha, remitente, estado) VALUES (?, ?, ?, NOW(), ?, 'informativo')`,
            [comunicadoId, title, body, postTeacherName]
          );
          
          let studentIds: string[] = [];

          if (sendTo === 'student') {
            studentIds.push(targetId);
          } else if (sendTo === 'all') { // All students of this teacher
            const [studentsResult] = await conn.query<RowDataPacket[]>(
              `SELECT DISTINCT ec.id_estudiante 
               FROM estudiantes_cursos ec
               JOIN cursos c ON ec.id_curso = c.id
               WHERE c.id_instructor = ?`,
              [targetId] // Here, targetId is the teacherId
            );
            studentIds = studentsResult.map(row => row.id_estudiante);
          }

          // You would need a recipients table to link comunicados to specific students
          // For now, this is a general broadcast to students of a teacher
        }
        
        await conn.commit();
        res.status(201).json({ mensaje: 'Anuncio enviado exitosamente.' });
        break;

      case 'PUT':
        const { id: updateId, title: updateTitle, body: updateBody } = req.body;
        if (!updateId || !updateTitle || !updateBody) {
            return res.status(400).json({ error: 'Faltan campos para actualizar.' });
        }
        
        await conn.beginTransaction();
        try {
            if (String(updateId).startsWith('ANUNCIO-')) {
                await conn.query(
                    'UPDATE anuncios_cursos SET titulo = ?, contenido = ? WHERE id = ?',
                    [updateTitle, updateBody, updateId]
                );
            } else if (String(updateId).startsWith('COM-')) {
                await conn.query(
                    'UPDATE comunicados SET titulo = ?, contenido = ? WHERE id = ?',
                    [updateTitle, updateBody, updateId]
                );
            } else {
                return res.status(400).json({ error: 'ID de anuncio no válido.' });
            }
            await conn.commit();
            res.status(200).json({ mensaje: 'Anuncio actualizado correctamente.' });
        } catch(e) {
            await conn.rollback();
            throw e;
        }
        break;
        
      case 'DELETE':
        const { id: deleteId } = req.body;
        if (!deleteId) {
            return res.status(400).json({ error: 'ID del anuncio es requerido.' });
        }
        await conn.beginTransaction();
        try {
            let deleted = false;
            if (String(deleteId).startsWith('ANUNCIO-')) {
                const [result] = await conn.query<ResultSetHeader>('DELETE FROM anuncios_cursos WHERE id = ?', [deleteId]);
                if (result.affectedRows > 0) deleted = true;
            } else if (String(deleteId).startsWith('COM-')) {
                 const [result] = await conn.query<ResultSetHeader>('DELETE FROM comunicados WHERE id = ?', [deleteId]);
                if (result.affectedRows > 0) deleted = true;
            }
            
            if (!deleted) {
                return res.status(404).json({ error: 'Anuncio no encontrado.' });
            }
            
            await conn.commit();
            res.status(200).json({ mensaje: 'Anuncio eliminado correctamente.' });
        } catch (e) {
            await conn.rollback();
            throw e;
        }
        break;

      default:
        res.setHeader('Allow', ['GET', 'POST', 'PUT', 'DELETE']);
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
