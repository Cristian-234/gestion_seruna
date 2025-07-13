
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
        // 1. Get Courses Count
        const [coursesResult]: any[] = await conn.query('SELECT COUNT(*) as count FROM cursos WHERE id_instructor = ?', [id]);
        const coursesCount = coursesResult[0].count;

        // 2. Get Students Count
        const [studentsResult]: any[] = await conn.query(`
            SELECT COUNT(DISTINCT ec.id_estudiante) as count 
            FROM estudiantes_cursos ec
            JOIN cursos c ON ec.id_curso = c.id
            WHERE c.id_instructor = ?`, 
            [id]
        );
        const studentsCount = studentsResult[0].count;
        
        // 3. Get Today's Classes
        const dayMapping: { [key: number]: string } = { 1: 'Lun', 2: 'Mar', 3: 'Mié', 4: 'Jue', 5: 'Vie' };
        const todayDayAbbr = dayMapping[new Date().getDay()];
        let upcomingClasses: UpcomingClass[] = [];
        if (todayDayAbbr) {
            const [todayClassesResult]: any[] = await conn.query(
                `SELECT id, nombre, horario, nivel, grado, seccion FROM cursos WHERE id_instructor = ? AND horario LIKE ? ORDER BY horario`,
                [id, `%${todayDayAbbr}%`]
            );
            upcomingClasses = todayClassesResult.map((course: any): UpcomingClass => {
                const timeMatch = course.horario.match(/(\d{2}:\d{2}-\d{2}:\d{2})/);
                return {
                    id: course.id,
                    time: timeMatch ? timeMatch[0].split('-')[0] : 'N/A',
                    subject: course.nombre,
                    classInfo: `${course.nivel} ${course.grado}º ${course.seccion}`,
                };
            }).sort((a: UpcomingClass, b: UpcomingClass) => a.time.localeCompare(b.time));
        }
        
        // 4. Get Today's Attendance Percentage
        const todayDate = format(new Date(), 'yyyy-MM-dd');
        const [attendanceResult]: any[] = await conn.query(`
            SELECT 
                SUM(CASE WHEN ra.estado = 'Presente' THEN 1 ELSE 0 END) as presentes,
                COUNT(ra.id) as total
            FROM registros_asistencia ra
            JOIN cursos c ON ra.id_curso = c.id
            WHERE c.id_instructor = ? AND ra.fecha = ?`,
            [id, todayDate]
        );
        
        let todayAttendance = 0;
        if (attendanceResult.length > 0 && attendanceResult[0].total > 0) {
            todayAttendance = Math.round((attendanceResult[0].presentes / attendanceResult[0].total) * 100);
        } else {
            todayAttendance = 100;
        }

        res.status(200).json({
            coursesCount,
            studentsCount,
            todayAttendance,
            todayClasses: upcomingClasses, // Changed from count to actual classes
        });

    } catch (error) {
        console.error('Error al obtener datos del panel del profesor:', error);
        res.status(500).json({ error: 'Error interno del servidor', details: (error as Error).message });
    } finally {
        conn.release();
    }
}
