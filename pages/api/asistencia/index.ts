
import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { RowDataPacket } from 'mysql2';

interface AttendanceRecord {
  studentId: string;
  courseId: string;
  date: string; // YYYY-MM-DD
  status: 'Presente' | 'Ausente' | 'Tarde' | 'Justificado';
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  const attendanceData: AttendanceRecord[] = req.body;

  if (!Array.isArray(attendanceData) || attendanceData.length === 0) {
    return res.status(400).json({ error: 'Datos de asistencia no válidos o vacíos.' });
  }

  const conn = await getConnection();
  try {
    await conn.beginTransaction();

    const firstRecord = attendanceData[0];
    const courseId = firstRecord.courseId;
    const date = firstRecord.date;

    // Evitar duplicados: eliminar registros existentes para este curso y fecha
    await conn.query(
      'DELETE FROM registros_asistencia WHERE id_curso = ? AND fecha = ?',
      [courseId, date]
    );

    // Preparar la consulta de inserción múltiple
    const values = attendanceData.map(record => [
      `ASIST-${record.studentId}-${Date.now()}`,
      record.studentId,
      record.courseId,
      record.date,
      record.status,
    ]);

    // Insertar los nuevos registros
    await conn.query(
      `INSERT INTO registros_asistencia (id, id_estudiante, id_curso, fecha, estado) VALUES ?`,
      [values]
    );

    await conn.commit();
    res.status(201).json({ mensaje: 'Asistencia registrada exitosamente.' });
  } catch (error) {
    await conn.rollback();
    console.error('Error al registrar la asistencia:', error);
    res.status(500).json({ error: 'Error interno del servidor.', details: (error as Error).message });
  } finally {
    conn.release();
  }
}
