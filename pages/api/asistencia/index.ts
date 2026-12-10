import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { RowDataPacket } from 'mysql2';

interface AttendanceRecord {
  studentId: string;
  classId?: string;
  courseId?: string;
  date: string; // YYYY-MM-DD
  present: boolean;
  status?: 'Presente' | 'Ausente' | 'Tarde' | 'Justificado';
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const conn = await getConnection();
  try {
    if (req.method === 'POST') {
      const attendanceData: AttendanceRecord[] = req.body;

      if (!Array.isArray(attendanceData) || attendanceData.length === 0) {
        return res.status(400).json({ error: 'Datos de asistencia no válidos o vacíos.' });
      }

      await conn.beginTransaction();

      const firstRecord = attendanceData[0];
      const courseId = firstRecord.courseId || firstRecord.classId;
      const date = firstRecord.date;

      if (!courseId || !date) {
        await conn.rollback();
        return res.status(400).json({ error: 'Se requiere curso y fecha.' });
      }

      // Avoid duplicates: delete existing records for this class and date
      await conn.query(
        'DELETE FROM registros_asistencia WHERE id_curso = ? AND DATE(fecha) = ?',
        [courseId, date]
      );

      const [courseRows] = await conn.query<RowDataPacket[]>('SELECT nombre FROM cursos WHERE id = ? LIMIT 1', [courseId]);
      const courseName = Array.isArray(courseRows) && courseRows[0]?.nombre ? courseRows[0].nombre : null;

      // Prepare the multi-insert query
      const values = [];
      for (const [index, record] of attendanceData.entries()) {
        const [studentRows] = await conn.query<RowDataPacket[]>('SELECT nombre FROM estudiantes WHERE id = ? LIMIT 1', [record.studentId]);
        const studentName = Array.isArray(studentRows) && studentRows[0]?.nombre ? studentRows[0].nombre : null;
        values.push([
          `A${Date.now()}${index}`,
          record.studentId,
          studentName,
          courseId,
          courseName,
          date,
          record.status || (record.present ? 'Presente' : 'Ausente')
        ]);
      }

      if (values.length > 0) {
        await conn.query(
          `INSERT INTO registros_asistencia (id, id_estudiante, nombre_estudiante, id_curso, nombre_curso, fecha, estado) VALUES ?`,
          [values]
        );
      }
      
      await conn.commit();
      res.status(201).json({ mensaje: 'Asistencia registrada exitosamente.' });

    } else if (req.method === 'GET') {
      // Handle fetching attendance if needed
      const { clase_id, curso, fecha } = req.query;
      const courseId = curso || clase_id;
      if(!courseId || !fecha) {
        return res.status(400).json({ error: 'Se requiere curso y fecha.' });
      }
      
      const [rows] = await conn.query('SELECT * FROM registros_asistencia WHERE id_curso = ? AND DATE(fecha) = ?', [courseId, fecha]);
      res.status(200).json(rows);

    } else {
      res.setHeader('Allow', ['GET', 'POST']);
      res.status(405).json({ error: 'Método no permitido' });
    }
  } catch (error) {
    await conn.rollback();
    console.error('Error al registrar la asistencia:', error);
    res.status(500).json({ error: 'Error interno del servidor.', details: (error as Error).message });
  } finally {
    conn.release();
  }
}
