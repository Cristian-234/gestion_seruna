import type { NextApiRequest, NextApiResponse } from 'next';
import type { RowDataPacket } from 'mysql2/promise';
import { institutionalNotices, type SchoolNotice } from '@/lib/school-notices';
import { assignedCourses, currentEnrollment, currentScope, readStudentOverview } from '@/lib/student-overview';

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  return readStudentOverview(req, res, async (conn, student) => {
    const [course] = await conn.execute<(RowDataPacket & SchoolNotice)[]>(`
      SELECT CONCAT('curso-',n.id) AS id,n.titulo AS title,n.contenido AS body,
        DATE_FORMAT(n.created_at,'%Y-%m-%dT%H:%i:%s') AS date,
        CONCAT(c.nombre,' · ',CONCAT_WS(' ',u.nombre,u.apellidos)) AS sender,'informativo' AS status
      ${currentEnrollment} ${assignedCourses} JOIN anuncios_cursos n ON n.id_curso=c.id
      JOIN usuarios u ON u.id=n.id_autor
      WHERE ${currentScope} ORDER BY n.created_at DESC,n.id DESC
    `, [student]);
    const school = await institutionalNotices(conn, 'estudiantes');
    return [...course, ...school].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  }, { idParam: 'studentId' });
}
