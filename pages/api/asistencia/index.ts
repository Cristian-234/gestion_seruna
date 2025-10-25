import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { RowDataPacket } from 'mysql2';

interface AttendanceRecord {
  studentId: number; // Corresponds to 'estudiantes.id'
  classId: number; // Corresponds to 'clases.id'
  date: string; // YYYY-MM-DD
  present: boolean;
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
      const classId = firstRecord.classId;
      const date = firstRecord.date;

      // Avoid duplicates: delete existing records for this class and date
      await conn.query(
        'DELETE FROM asistencia WHERE clase_id = ? AND DATE(fecha) = ?',
        [classId, date]
      );

      // Prepare the multi-insert query
      const values = attendanceData.map(record => [
        record.studentId,
        record.present,
        record.classId,
        date // Use the same date for all records in the batch
      ]);

      if (values.length > 0) {
        await conn.query(
          `INSERT INTO asistencia (estudiante_id, presente, clase_id, fecha) VALUES ?`,
          [values]
        );
      }
      
      await conn.commit();
      res.status(201).json({ mensaje: 'Asistencia registrada exitosamente.' });

    } else if (req.method === 'GET') {
      // Handle fetching attendance if needed
      const { clase_id, fecha } = req.query;
      if(!clase_id || !fecha) {
        return res.status(400).json({ error: 'Se requiere clase_id y fecha.' });
      }
      
      const [rows] = await conn.query('SELECT * FROM asistencia WHERE clase_id = ? AND DATE(fecha) = ?', [clase_id, fecha]);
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
