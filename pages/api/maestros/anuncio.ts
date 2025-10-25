import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

interface AnnouncementRequest {
    teacherId: string; // This is the 'identificador' from 'usuarios' table
    title: string;
    body: string;
    sendTo: 'all' | 'class' | 'student';
    targetId: string; // Could be clase_id or estudiante_id
}

interface Notice extends RowDataPacket {
  id: number;
  titulo: string;
  contenido: string;
  fecha: Date;
  emisor_nombre: string;
  emisor_apellido: string;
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

        // Get announcements sent by this teacher
        const [generalAnnouncements] = await conn.query<Notice[]>(
            `SELECT a.id, a.titulo, a.contenido, a.fecha, p.nombre as emisor_nombre, p.apellido as emisor_apellido
             FROM avisos a
             JOIN profesores p ON a.identificador_emisor = p.identificador
             WHERE a.identificador_emisor = ? ORDER BY a.fecha DESC`,
            [queryTeacherId]
        );

        const allAnnouncements = generalAnnouncements.map(a => ({ 
            id: a.id,
            titulo: a.titulo,
            contenido: a.contenido,
            fecha: a.fecha,
            remitente: `${a.emisor_nombre} ${a.emisor_apellido}`,
            tipo: a.clase_id ? 'Anuncio de Curso' : 'Comunicado General'
        }));

        res.status(200).json(allAnnouncements);
        break;

      case 'POST':
        const { teacherId, title, body, sendTo, targetId } = req.body as AnnouncementRequest;
        if (!teacherId || !title || !body || !sendTo) {
          return res.status(400).json({ error: 'Faltan campos obligatorios.' });
        }

        await conn.beginTransaction();
        
        const [result] = await conn.query<ResultSetHeader>(
            `INSERT INTO avisos (identificador_emisor, identificador_editor, titulo, contenido, importancia, rol_destino, clase_id) 
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            [
                teacherId, 
                teacherId, // Assuming teacher is also the editor
                title, 
                body, 
                1, // Default importance
                sendTo === 'student' ? 'estudiante' : null,
                sendTo === 'class' ? targetId : null
            ]
        );
        
        await conn.commit();
        res.status(201).json({ mensaje: 'Anuncio enviado exitosamente.', id: result.insertId });
        break;

      case 'PUT':
        const { id: updateId, title: updateTitle, body: updateBody } = req.body;
        if (!updateId || !updateTitle || !updateBody) {
            return res.status(400).json({ error: 'Faltan campos para actualizar.' });
        }
        
        await conn.query(
            'UPDATE avisos SET titulo = ?, contenido = ? WHERE id = ?',
            [updateTitle, updateBody, updateId]
        );
        res.status(200).json({ mensaje: 'Anuncio actualizado correctamente.' });
        break;
        
      case 'DELETE':
        const { id: deleteId } = req.body;
        if (!deleteId) {
            return res.status(400).json({ error: 'ID del anuncio es requerido.' });
        }
        const [deleteResult] = await conn.query<ResultSetHeader>('DELETE FROM avisos WHERE id = ?', [deleteId]);
        
        if (deleteResult.affectedRows === 0) {
            return res.status(404).json({ error: 'Anuncio no encontrado.' });
        }
        
        res.status(200).json({ mensaje: 'Anuncio eliminado correctamente.' });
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
