import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { id } = req.query;
  
  if (!id || typeof id !== 'string') {
    return res.status(400).json({ error: 'ID del profesor es requerido' });
  }

  const conn = await getConnection();

  try {
    switch (req.method) {
      case 'GET':
        const [profesores] = await conn.query(`
          SELECT 
            p.*,
            p.nombre as primer_nombre,
            CONCAT(c.nombre, ' - ', c.seccion) as clase_display
          FROM profesores p
          LEFT JOIN clases c ON p.clase_id = c.id
          WHERE p.identificador = ?
        `, [id]);

        if (!Array.isArray(profesores) || profesores.length === 0) {
          return res.status(404).json({ error: 'Profesor no encontrado' });
        }

        res.status(200).json(profesores[0]);
        break;

      case 'PUT':
        const updateData = req.body;
        
        // The frontend sends 'nombre', but the DB has 'nombre'. No mapping needed.
        // Let's ensure primer_nombre is not in the payload if it exists from older logic
        if (updateData.primer_nombre) {
            delete updateData.primer_nombre;
        }

        const [existingTeacher] = await conn.query(
          'SELECT id FROM profesores WHERE identificador = ?',
          [id]
        );

        if (!Array.isArray(existingTeacher) || existingTeacher.length === 0) {
          return res.status(404).json({ error: 'Profesor no encontrado' });
        }

        const updateFields = Object.keys(updateData)
          .filter(key => updateData[key] !== undefined)
          .map(key => `${key} = ?`);

        if (updateFields.length === 0) {
          return res.status(400).json({ error: 'No hay campos para actualizar' });
        }

        const updateValues = Object.values(updateData).filter(v => v !== undefined);
        updateValues.push(id);

        const query = `UPDATE profesores SET ${updateFields.join(', ')} WHERE identificador = ?`;
        
        await conn.query(query, updateValues);

        res.status(200).json({ mensaje: 'Profesor actualizado exitosamente' });
        break;

      case 'DELETE':
        // We delete from usuarios, and the foreign key constraint should cascade to 'profesores'
        await conn.query('DELETE FROM usuarios WHERE identificador = ?', [id]);
        
        res.status(200).json({ mensaje: 'Profesor eliminado exitosamente' });
        break;

      default:
        res.setHeader('Allow', ['GET', 'PUT', 'DELETE']);
        res.status(405).json({ error: 'Método no permitido' });
    }
  } catch (error) {
    console.error('Error en API de profesor:', error);
    res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
  } finally {
    conn.release();
  }
}
