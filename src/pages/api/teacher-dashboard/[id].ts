
import type { RowDataPacket } from 'mysql2/promise';
import { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { unstable_noStore as noStore } from 'next/cache';
import { format } from 'date-fns';
import { es } from 'date-fns/locale';

interface UpcomingClass {
  id: string;
  time: string;
  subject: string;
  classInfo: string;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    noStore();
    const { id } = req.query;

    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Método no permitido' });
    }

    if (!id || typeof id !== 'string') {
        return res.status(400).json({ error: 'ID de profesor es requerido' });
    }

    const conn = await getConnection();
    try {
        const todayDayName = format(new Date(), 'EEEE', { locale: es });
        const todayDate = format(new Date(), 'yyyy-MM-dd');

        // Execute all queries in parallel
        const [
            coursesResult,
            studentsResult,
            todayClassesResult,
            attendanceResult
        ] = await Promise.all([
            conn.query('SELECT COUNT(*) as count FROM cursos WHERE id_instructor = ?', [id]),
            conn.query(`
                SELECT COUNT(DISTINCT ec.id_estudiante) as count 
                FROM estudiantes_cursos ec
                JOIN cursos c ON ec.id_curso = c.id
                WHERE c.id_instructor = ?`, 
                [id]
            ),
            conn.query(
                `SELECT 
                    h.id_curso,
                    h.hora_inicio,
                    h.materia,
                    c.nivel,
                    c.grado,
                    c.seccion
                 FROM horarios h
                 JOIN cursos c ON h.id_curso = c.id
                 WHERE h.id_docente = ? AND h.dia = ? ORDER BY h.hora_inicio`,
                [id, todayDayName]
            ),
            conn.query(`
                SELECT 
                    SUM(CASE WHEN ra.estado = 'Presente' THEN 1 ELSE 0 END) as presentes,
                    COUNT(ra.id) as total
                FROM registros_asistencia ra
                JOIN cursos c ON ra.id_curso = c.id
                WHERE c.id_instructor = ? AND ra.fecha = ?`,
                [id, todayDate]
            ),
        ]);

        const coursesCount = (coursesResult[0] as RowDataPacket[])[0].count;
        const studentsCount = (studentsResult[0] as RowDataPacket[])[0].count;

        const upcomingClasses: UpcomingClass[] = (todayClassesResult[0] as RowDataPacket[]).map((course): UpcomingClass => {
            return {
                id: course.id_curso,
                time: course.hora_inicio,
                subject: course.materia,
                classInfo: `${course.nivel} ${course.grado}º ${course.seccion || ''}`,
            };
        });
        
        let todayAttendance = 0;
        const attendanceData = (attendanceResult[0] as RowDataPacket[])[0];
        if (attendanceData && attendanceData.total > 0) {
            todayAttendance = Math.round((attendanceData.presentes / attendanceData.total) * 100);
        } else {
            todayAttendance = 100;
        }

        res.status(200).json({
            coursesCount,
            studentsCount,
            todayAttendance,
            todayClasses: upcomingClasses,
        });

    } catch (error) {
        console.error('Error al obtener datos del panel del profesor:', error);
        res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
    } finally {
        conn.release();
    }
}
