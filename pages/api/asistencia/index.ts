import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';

interface AttendanceRecord {
  id: string;
  id_estudiante: string;
  nombre_estudiante: string;
  id_curso: string;
  nombre_curso: string;
  fecha: string;
  estado: 'Presente' | 'Ausente' | 'Tarde' | 'Justificado';
}

interface CreateAttendanceRequest {
  records: AttendanceRecord[];
}

interface UpdateAttendanceRequest {
  id: string;
  estado: 'Presente' | 'Ausente' | 'Tarde' | 'Justificado';
}

interface DeleteAttendanceRequest {
  id: string;
}

interface BulkSaveRequest {
  curso: string;
  fecha: string;
  registros: Array<{
    id_estudiante: string;
    nombre_estudiante: string;
    estado: 'Presente' | 'Ausente' | 'Tarde' | 'Justificado';
  }>;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  
  try {
    if (req.method === 'GET') {
      const { curso, fecha, estudiante, porFecha, nivel, grado, seccion } = req.query;
      
      if (porFecha === '1') {
        const query = `
          SELECT 
            fecha,
            SUM(CASE WHEN estado = 'Presente' THEN 1 ELSE 0 END) as presente,
            SUM(CASE WHEN estado = 'Ausente' THEN 1 ELSE 0 END) as ausente,
            SUM(CASE WHEN estado = 'Tarde' THEN 1 ELSE 0 END) as tarde,
            SUM(CASE WHEN estado = 'Justificado' THEN 1 ELSE 0 END) as justificado
          FROM registros_asistencia 
          WHERE fecha >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)
          GROUP BY fecha 
          ORDER BY fecha DESC
        `;
        
        const [rows] = await conn.query(query);
        return res.status(200).json(rows);
      }
      
      let query = `
        SELECT 
          ra.*, 
          e.primer_nombre, 
          e.apellido, 
          e.url_avatar, 
          e.nivel,
          e.grado,
          e.seccion,
          c.nombre as nombre_curso,
          c.codigo as codigo_curso,
          c.horario as horario_curso
        FROM registros_asistencia ra
        JOIN estudiantes e ON ra.id_estudiante = e.id
        JOIN cursos c ON ra.id_curso = c.id
        WHERE 1=1
      `;
      const params: any[] = [];
      
      if (curso) {
        query += ' AND ra.id_curso = ?';
        params.push(curso);
      }
      
      if (fecha) {
        query += ' AND ra.fecha = ?';
        params.push(fecha);
      }
      
      if (estudiante) {
        query += ' AND ra.id_estudiante = ?';
        params.push(estudiante);
      }

      if (nivel) {
        query += ' AND e.nivel = ?';
        params.push(nivel);
      }

      if (grado) {
        query += ' AND e.grado = ?';
        params.push(grado);
      }

      if (seccion) {
        query += ' AND e.seccion = ?';
        params.push(seccion);
      }
      
      query += ' ORDER BY e.apellido, e.primer_nombre, ra.fecha DESC';
      
      const [rows] = await conn.query(query, params);
      return res.status(200).json(rows);
    }
    
    if (req.method === 'POST') {
      const { records, bulkSave }: CreateAttendanceRequest & { bulkSave?: BulkSaveRequest } = req.body;
      
      if (bulkSave) {
        const { curso, fecha, registros } = bulkSave;
        
        if (!curso || !fecha || !registros || !Array.isArray(registros)) {
          return res.status(400).json({ error: 'Datos de guardado masivo incompletos' });
        }

        await conn.beginTransaction();
        
        try {
          for (const registro of registros) {
            const { id_estudiante, nombre_estudiante, estado } = registro;
            
            const [existing] = await conn.query(
              'SELECT id FROM registros_asistencia WHERE id_estudiante = ? AND id_curso = ? AND fecha = ?',
              [id_estudiante, curso, fecha]
            );
            
            if (Array.isArray(existing) && existing.length > 0) {
              await conn.query(
                'UPDATE registros_asistencia SET estado = ?, nombre_estudiante = ? WHERE id_estudiante = ? AND id_curso = ? AND fecha = ?',
                [estado, nombre_estudiante, id_estudiante, curso, fecha]
              );
            } else {
              const id = `A${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
              await conn.query(
                'INSERT INTO registros_asistencia (id, id_estudiante, nombre_estudiante, id_curso, nombre_curso, fecha, estado) VALUES (?, ?, ?, ?, (SELECT nombre FROM cursos WHERE id = ?), ?, ?)',
                [id, id_estudiante, nombre_estudiante, curso, curso, fecha, estado]
              );
            }
          }
          
          await conn.commit();
          return res.status(201).json({ message: 'Asistencia guardada exitosamente', registrosGuardados: registros.length });
        } catch (error) {
          await conn.rollback();
          throw error;
        }
      }
      
      if (!records || !Array.isArray(records) || records.length === 0) {
        return res.status(400).json({ error: 'Se requieren registros de asistencia' });
      }
      
      await conn.beginTransaction();
      
      try {
        for (const record of records) {
          const { id, id_estudiante, nombre_estudiante, id_curso, nombre_curso, fecha, estado } = record;
          
          const [existing] = await conn.query(
            'SELECT id FROM registros_asistencia WHERE id_estudiante = ? AND id_curso = ? AND fecha = ?',
            [id_estudiante, id_curso, fecha]
          );
          
          if (Array.isArray(existing) && existing.length > 0) {
            await conn.query(
              'UPDATE registros_asistencia SET estado = ?, nombre_estudiante = ?, nombre_curso = ? WHERE id_estudiante = ? AND id_curso = ? AND fecha = ?',
              [estado, nombre_estudiante, nombre_curso, id_estudiante, id_curso, fecha]
            );
          } else {
            await conn.query(
              'INSERT INTO registros_asistencia (id, id_estudiante, nombre_estudiante, id_curso, nombre_curso, fecha, estado) VALUES (?, ?, ?, ?, ?, ?, ?)',
              [id, id_estudiante, nombre_estudiante, id_curso, nombre_curso, fecha, estado]
            );
          }
        }
        
        await conn.commit();
        return res.status(201).json({ message: 'Registros de asistencia guardados exitosamente' });
      } catch (error) {
        await conn.rollback();
        throw error;
      }
    }
    
    if (req.method === 'PUT') {
      const { id, estado }: UpdateAttendanceRequest = req.body;
      
      if (!id || !estado) {
        return res.status(400).json({ error: 'ID y estado son requeridos' });
      }
      
      await conn.query(
        'UPDATE registros_asistencia SET estado = ? WHERE id = ?',
        [estado, id]
      );
      
      return res.status(200).json({ message: 'Registro actualizado exitosamente' });
    }
    
    if (req.method === 'DELETE') {
      const { id }: DeleteAttendanceRequest = req.body;
      
      if (!id) {
        return res.status(400).json({ error: 'ID es requerido' });
      }
      
      await conn.query('DELETE FROM registros_asistencia WHERE id = ?', [id]);
      
      return res.status(200).json({ message: 'Registro eliminado exitosamente' });
    }
    
    res.status(405).json({ error: 'Método no permitido' });
  } catch (error) {
    console.error('Error en API de asistencia:', error);
    res.status(500).json({ error: 'Error interno del servidor', detalle: (error as Error).message });
  } finally {
    conn.release();
  }
} 