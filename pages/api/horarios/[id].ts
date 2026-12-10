import type { ResultSetHeader } from 'mysql2/promise';
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { id } = req.query;
  if (!id || typeof id !== 'string') {
    return res.status(400).json({ error: 'ID de horario requerido' });
  }
  const conn = await getConnection();
  try {
    switch (req.method) {
      case 'GET': {
        const [horarios] = await conn.query('SELECT * FROM horarios WHERE id = ?', [id]);
        if (!Array.isArray(horarios) || horarios.length === 0) {
          return res.status(404).json({ error: 'Horario no encontrado' });
        }
        res.status(200).json(horarios[0]);
        break;
      }
      case 'PUT': {
        const {
          dia, hora_inicio, hora_fin, materia, id_curso, id_docente, seccion, nivel, grado
        } = req.body;
        if (!dia || !hora_inicio || !hora_fin || !materia || !nivel || grado == null) {
          return res.status(400).json({ error: 'Faltan campos obligatorios' });
        }
        const [result] = await conn.query(`
          UPDATE horarios 
          SET dia = ?, hora_inicio = ?, hora_fin = ?, materia = ?, id_curso = ?, id_docente = ?, seccion = ?, nivel = ?, grado = ?
          WHERE id = ?
        `, [dia, hora_inicio, hora_fin, materia, id_curso, id_docente, seccion, nivel, grado, id]);
        if ((result as ResultSetHeader).affectedRows === 0) {
          return res.status(404).json({ error: 'Horario no encontrado' });
        }
        res.status(200).json({ message: 'Horario actualizado exitosamente' });
        break;
      }
      case 'DELETE': {
        const [result] = await conn.query('DELETE FROM horarios WHERE id = ?', [id]);
        if ((result as ResultSetHeader).affectedRows === 0) {
          return res.status(404).json({ error: 'Horario no encontrado' });
        }
        res.status(200).json({ message: 'Horario eliminado exitosamente' });
        break;
      }
      default:
        res.setHeader('Allow', ['GET', 'PUT', 'DELETE']);
        res.status(405).json({ error: `Método ${req.method} no permitido` });
    }
  } catch (error) {
    console.error('Error en horarios:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  } finally {
    conn.release();
  }
} 