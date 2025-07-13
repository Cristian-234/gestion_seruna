import type { NextApiRequest, NextApiResponse } from 'next';
import { getConnection } from '@/lib/db';
import { RowDataPacket } from 'mysql2';

interface AnnouncementRequest {
    teacherId: string;
    title: string;
    body: string;
    sendTo: 'all' | 'class' | 'student';
    targetId: string; // Could be courseId or studentId
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Método no permitido' });
    }

    const { teacherId, title, body, sendTo, targetId } = req.body as AnnouncementRequest;

    if (!teacherId || !title || !body || !sendTo || (sendTo !== 'all' && !targetId)) {
        return res.status(400).json({ error: 'Faltan campos obligatorios.' });
    }

    const conn = await getConnection();
    try {
        await conn.beginTransaction();
        const teacherNameResult = await conn.query('SELECT nombre FROM profesores WHERE id = ?', [teacherId]);
        const teacherName = (teacherNameResult[0] as any[])[0]?.nombre || 'Docente';
        
        // Case 1: Send to a specific class/course
        if (sendTo === 'class') {
            await conn.query(
                `INSERT INTO anuncios_cursos (id_curso, titulo, contenido, fecha) VALUES (?, ?, ?, NOW())`,
                [targetId, title, body]
            );
        } 
        
        // Case 2 & 3: Send to one or all students (uses comunicados table)
        else {
            const [result] = await conn.query(
                `INSERT INTO comunicados (titulo, contenido, fecha, remitente, estado) VALUES (?, ?, NOW(), ?, 'informativo')`,
                [title, body, teacherName]
            );
            const comunicadoId = (result as any).insertId;

            let studentIds: string[] = [];

            if (sendTo === 'student') {
                studentIds.push(targetId);
            } 
            else if (sendTo === 'all') {
                // Get all students for the teacher
                const [studentsResult] = await conn.query(
                    `SELECT DISTINCT ec.id_estudiante 
                     FROM estudiantes_cursos ec
                     JOIN cursos c ON ec.id_curso = c.id
                     WHERE c.id_instructor = ?`,
                    [teacherId]
                );
                studentIds = (studentsResult as any[]).map(row => row.id_estudiante);
            }

            if (studentIds.length > 0) {
                 // Get user IDs from student IDs
                 const [userRows] = await conn.query<RowDataPacket[]>(
                    `SELECT id FROM usuarios WHERE identificador IN (?) AND rol = 'estudiante'`,
                    [studentIds]
                );
                const userIds = userRows.map(row => row.id);

                if (userIds.length > 0) {
                    const values = userIds.map(userId => [comunicadoId, userId]);
                    await conn.query(
                        `INSERT INTO destinatarios_comunicados (id_comunicado, id_usuario) VALUES ?`,
                        [values]
                    );
                }
            }
        }
        
        await conn.commit();
        res.status(201).json({ mensaje: 'Anuncio enviado exitosamente.' });

    } catch (error) {
        await conn.rollback();
        console.error('Error al enviar el anuncio:', error);
        res.status(500).json({ error: 'Error interno del servidor.', details: (error as Error).message });
    } finally {
        conn.release();
    }
}
