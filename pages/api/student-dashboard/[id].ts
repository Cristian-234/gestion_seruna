import { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { unstable_noStore as noStore } from 'next/cache';

interface Course {
  id: string;
  nombre: string;
  progreso: number;
}

interface SchoolEvent {
  id: string;
  titulo: string;
  fecha: string;
  tipo: string;
}

interface Notice {
  titulo: string;
  fecha: string;
  remitente?: string;
}

interface Task {
  titulo: string;
  fecha_entrega: string;
  curso: string;
}

interface AttendanceSummary {
    Presente: number;
    Ausente: number;
    Tarde: number;
    Justificado: number;
}

async function getStudentDashboardData(studentId: string) {
    noStore();
    const conn = await getConnection();
    try {
        const [
            cursos, 
            eventos, 
            avisos, 
            anuncios, 
            promedioResult, 
            tareas, 
            attendanceSummaryResult
        ] = await Promise.all([
            conn.query(
                `SELECT c.id, c.nombre, ec.progreso, c.descripcion, c.instructor, c.avatar_instructor 
                 FROM estudiantes_cursos ec 
                 JOIN cursos c ON c.id = ec.id_curso 
                 WHERE ec.id_estudiante = ?`,
                [studentId]
            ).then(([rows]) => rows as any[]),

            conn.query(
                `SELECT id, titulo, fecha, tipo FROM eventos_escolares WHERE fecha >= CURDATE() ORDER BY fecha ASC LIMIT 5`
            ).then(([rows]) => rows as any[]),
            
            conn.query(
                `SELECT titulo, fecha, remitente FROM comunicados ORDER BY fecha DESC LIMIT 3`
            ).then(([rows]) => rows as any[]),
            
            conn.query(
                `SELECT a.titulo, a.fecha, c.nombre AS remitente 
                 FROM anuncios_cursos a
                 JOIN estudiantes_cursos ec ON a.id_curso = ec.id_curso
                 JOIN cursos c ON a.id_curso = c.id
                 WHERE ec.id_estudiante = ? 
                 ORDER BY a.fecha DESC 
                 LIMIT 3`,
                [studentId]
            ).then(([rows]) => rows as any[]),
            
            conn.query(
                `SELECT ROUND(AVG(promedio), 2) AS promedio_general FROM notas_bimestre WHERE id_estudiante = ?`,
                [studentId]
            ).then(([rows]) => rows as any[]),
            
            conn.query(`
                SELECT t.titulo, t.fecha_entrega, c.nombre AS curso FROM tareas t
                JOIN estudiantes_cursos ec ON t.id_curso = ec.id_curso
                JOIN cursos c ON t.id_curso = c.id
                LEFT JOIN entregas e ON t.id = e.id_tarea AND e.id_estudiante = ec.id_estudiante
                WHERE ec.id_estudiante = ? AND e.id IS NULL AND t.fecha_entrega >= CURDATE() 
                ORDER BY t.fecha_entrega ASC LIMIT 3`,
                [studentId]
            ).then(([rows]) => rows as any[]),

            conn.query(`
                SELECT 
                    SUM(CASE WHEN estado = 'Presente' THEN 1 ELSE 0 END) AS Presente,
                    SUM(CASE WHEN estado = 'Ausente' THEN 1 ELSE 0 END) AS Ausente,
                    SUM(CASE WHEN estado = 'Tarde' THEN 1 ELSE 0 END) AS Tarde,
                    SUM(CASE WHEN estado = 'Justificado' THEN 1 ELSE 0 END) AS Justificado
                FROM registros_asistencia 
                WHERE id_estudiante = ?`, 
                [studentId]
            ).then(([rows]) => rows as any[]),
        ]);

        const attendanceSummary: AttendanceSummary = {
            Presente: Number(attendanceSummaryResult[0].Presente) || 0,
            Ausente: Number(attendanceSummaryResult[0].Ausente) || 0,
            Tarde: Number(attendanceSummaryResult[0].Tarde) || 0,
            Justificado: Number(attendanceSummaryResult[0].Justificado) || 0,
        };

        return {
            cursos: cursos as Course[],
            eventos: eventos as SchoolEvent[],
            notificaciones: { avisos: avisos as Notice[], anuncios: anuncios as Notice[] },
            promedio: promedioResult[0] || { promedio_general: 0 },
            tareas: tareas as Task[],
            asistencia: attendanceSummary,
        };
    } finally {
        conn.release();
    }
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    const { id } = req.query;

    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Método no permitido' });
    }

    if (!id || typeof id !== 'string') {
        return res.status(400).json({ error: 'ID de estudiante es requerido' });
    }

    try {
        const data = await getStudentDashboardData(id);
        res.status(200).json(data);
    } catch (error) {
        console.error('Error al obtener datos del panel del estudiante:', error);
        res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
    }
}
