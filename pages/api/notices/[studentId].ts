import type { RowDataPacket } from 'mysql2/promise';
import { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { unstable_noStore as noStore } from 'next/cache';

interface Notice {
  id: string;
  title: string;
  date: string; 
  sender: string;
  status: "urgente" | "informativo" | "normal" | "warning";
  body?: string;
  fileName?: string | null;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const { studentId } = req.query;

  if (req.method !== 'GET') {
    return res.status(405).json({ error: 'Método no permitido' });
  }

  if (!studentId || typeof studentId !== 'string') {
    return res.status(400).json({ error: 'ID de estudiante es requerido.' });
  }
  
  noStore();
  const conn = await getConnection();
  try {
    // 1. Get general announcements
    const [generalNoticesResult] = await conn.query(
      `SELECT id, titulo, fecha, remitente, estado, contenido, nombre_archivo FROM comunicados ORDER BY fecha DESC`
    );
    const generalNotices = (generalNoticesResult as RowDataPacket[]).map(n => ({
        id: n.id,
        title: n.titulo,
        date: n.fecha,
        sender: n.remitente,
        status: n.estado,
        body: n.contenido,
        fileName: n.nombre_archivo,
    }));

    // 2. Get student's courses
    const [studentCoursesResult] = await conn.query(
        `SELECT id_curso FROM estudiantes_cursos WHERE id_estudiante = ?`,
        [studentId]
    );
    const courseIds = (studentCoursesResult as RowDataPacket[]).map(c => c.id_curso);

    let courseNotices: Notice[] = [];
    if (courseIds.length > 0) {
        // 3. Get announcements for those courses
        const [courseNoticesResult] = await conn.query(
        `SELECT a.id, a.titulo, a.fecha, a.contenido, c.nombre AS remitente 
         FROM anuncios_cursos a
         JOIN cursos c ON a.id_curso = c.id
         WHERE a.id_curso IN (?)
         ORDER BY a.fecha DESC`,
        [courseIds]
      );
      courseNotices = (courseNoticesResult as RowDataPacket[]).map(n => ({
        id: n.id,
        title: n.titulo,
        date: n.fecha,
        sender: n.remitente,
        status: "informativo" as const, // Course announcements are informational by default
        body: n.contenido,
        fileName: null,
      }));
    }

    // 4. Combine and sort
    const allNotices = [...generalNotices, ...courseNotices];
    allNotices.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    
    res.status(200).json(allNotices);
  } catch (error) {
    console.error('Error fetching notices:', error);
    res.status(500).json({ error: 'Error interno del servidor.' });
  } finally {
    conn.release();
  }
}
