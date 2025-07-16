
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
          WHERE e.id = ?
        `, [id]);

        if (!Array.isArray(estudiantes) || estudiantes.length === 0) {
          return res.status(404).json({ error: 'Estudiante no encontrado' });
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

        // Remove nivel_grado if it exists, as it's not a real column
        if ('nivel_grado' in updateData) {
          delete updateData.nivel_grado;
        }

        const updateFields = Object.keys(updateData)
          .filter(key => updateData[key] !== undefined)
          .map(key => `${key} = ?`);

        const updateValues = Object.keys(updateData)
          .filter(key => updateData[key] !== undefined)
          .map(key => updateData[key]);

        if (updateFields.length === 0) {
          return res.status(400).json({ error: 'No hay campos para actualizar' });
        }

        const query = `UPDATE estudiantes SET ${updateFields.join(', ')} WHERE id = ?`;
        updateValues.push(id);

        await conn.query(query, updateValues);

        res.status(200).json({ mensaje: 'Estudiante actualizado exitosamente' });
        break;

      case 'DELETE':
        try {
          await conn.beginTransaction();

          const [studentToDelete] = await conn.query(
            'SELECT id FROM estudiantes WHERE id = ?',
            [id]
          );

          if (!Array.isArray(studentToDelete) || studentToDelete.length === 0) {
            await conn.rollback();
            return res.status(404).json({ error: 'Estudiante no encontrado' });
          }
          
          await conn.query('DELETE FROM entregas WHERE id_estudiante = ?', [id]);
          await conn.query('DELETE FROM registros_asistencia WHERE id_estudiante = ?', [id]);
          await conn.query('DELETE FROM estudiantes_cursos WHERE id_estudiante = ?', [id]);
          
          // Assuming puntuaciones_notas are linked to a student
          const [puntuaciones] = await conn.query<any[]>('SELECT id FROM puntuaciones_notas WHERE id_estudiante = ?', [id]);
          if(puntuaciones.length > 0){
            const puntuacionIds = puntuaciones.map(p => p.id);
            await conn.query('DELETE FROM valores_puntuaciones_notas WHERE id_puntuacion_nota IN (?)', [puntuacionIds]);
            await conn.query('DELETE FROM puntuaciones_notas WHERE id_estudiante = ?', [id]);
          }

          const [notas_bimestre] = await conn.query<any[]>('SELECT id FROM notas_bimestre WHERE id_estudiante = ?', [id]);
           if(notas_bimestre.length > 0){
            const notaBimestreIds = notas_bimestre.map(p => p.id);
            await conn.query('DELETE FROM entradas_notas WHERE id_nota_bimestre IN (?)', [notaBimestreIds]);
            await conn.query('DELETE FROM notas_bimestre WHERE id_estudiante = ?', [id]);
          }
          
          await conn.query('DELETE FROM estudiantes WHERE id = ?', [id]);
          await conn.query('DELETE FROM usuarios WHERE identificador = ?', [id]);

          await conn.commit();
          res.status(200).json({ mensaje: 'Estudiante eliminado exitosamente' });

        } catch (deleteError) {
          await conn.rollback();
          console.error('Error específico al eliminar estudiante:', deleteError);
          res.status(500).json({ error: 'Error al eliminar estudiante: ' + (deleteError as Error).message });
        }
        break;

      default:
        res.status(405).json({ error: 'Método no permitido' });
    }
  } catch (error) {
    console.error('Error en API de estudiante:', error);
    res.status(500).json({ error: 'Error interno del servidor' });
  } finally {
    conn.release();
  }
}
