
import type { ResultSetHeader } from 'mysql2/promise';
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { id } = req.query;
  
  if (!id || typeof id !== 'string') {
    return res.status(400).json({ error: 'ID del estudiante es requerido' });
  }

  const conn = await getConnection();

  try {
    switch (req.method) {
      case 'GET':
        const [estudiantes] = await conn.query(`
          SELECT 
            e.*,
            CONCAT(e.grado, '° de ', e.nivel) as clase_display
          FROM estudiantes e
          WHERE e.id = ? AND e.estado = 'Activo'
        `, [id]);

        if (!Array.isArray(estudiantes) || estudiantes.length === 0) {
          return res.status(404).json({ error: 'Estudiante no encontrado o inactivo.' });
        }

        res.status(200).json(estudiantes[0]);
        break;

      case 'PUT':
        const updateData = req.body;
        
        const [existingStudent] = await conn.query(
          'SELECT id FROM estudiantes WHERE id = ?',
          [id]
        );

        if (!Array.isArray(existingStudent) || existingStudent.length === 0) {
          return res.status(404).json({ error: 'Estudiante no encontrado' });
        }

        if ('nivel_grado' in updateData) {
          delete updateData.nivel_grado;
        }

        const fieldsToUpdate = Object.entries(updateData)
          .filter(([, value]) => value !== undefined && value !== null);

        if (fieldsToUpdate.length === 0) {
            return res.status(400).json({ error: 'No hay campos para actualizar' });
        }

        const setClause = fieldsToUpdate.map(([key]) => `${key} = ?`).join(', ');
        const values = fieldsToUpdate.map(([, value]) => value);
        values.push(id);
        
        const query = `UPDATE estudiantes SET ${setClause} WHERE id = ?`;

        await conn.query(query, values);

        res.status(200).json({ mensaje: 'Estudiante actualizado exitosamente' });
        break;

      case 'DELETE':
        // Soft delete: Change student status to 'Inactivo'
        const [deleteResult] = await conn.query(
          "UPDATE estudiantes SET estado = 'Inactivo' WHERE id = ?",
          [id]
        );
        
        if ((deleteResult as ResultSetHeader).affectedRows === 0) {
          return res.status(404).json({ error: 'Estudiante no encontrado.' });
        }
        
        await conn.query(
          "UPDATE usuarios SET rol = 'inactivo' WHERE identificador = ?",
          [id]
        );

        res.status(200).json({ mensaje: 'Estudiante desactivado exitosamente.' });
        break;

      default:
        res.setHeader('Allow', ['GET', 'PUT', 'DELETE']);
        res.status(405).json({ error: 'Método no permitido' });
    }
  } catch (error) {
    console.error('Error en API de estudiante:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
  } finally {
    conn.release();
  }
}
