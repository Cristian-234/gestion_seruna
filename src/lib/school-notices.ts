import type { PoolConnection, RowDataPacket } from 'mysql2/promise';

export interface SchoolNotice {
  id: string;
  title: string;
  date: string;
  sender: string;
  status: 'informativo' | 'urgente';
  body: string;
}

export interface CourseNotice {
  id: number;
  id_curso: number;
  curso: string;
  titulo: string;
  contenido: string;
  fecha: string;
}

export interface TeacherNoticeBoard {
  courses: { id: number; nombre: string; grado: number; seccion: string; nivel: string }[];
  published: CourseNotice[];
  received: SchoolNotice[];
}

export async function institutionalNotices(conn: PoolConnection, audience: 'docentes' | 'estudiantes' | 'apoderados') {
  const [rows] = await conn.execute<(RowDataPacket & SchoolNotice)[]>(`
    SELECT CONCAT('comunicado-',c.id) AS id,c.titulo AS title,c.contenido AS body,
      DATE_FORMAT(c.fecha_pub,'%Y-%m-%dT%H:%i:%s') AS date,CONCAT_WS(' ',u.nombre,u.apellidos) AS sender,
      'informativo' AS status
    FROM comunicados c JOIN usuarios u ON u.id=c.id_autor
    WHERE c.activo=1 AND c.publico_objetivo IN ('todos',?) AND c.fecha_pub<=NOW()
      AND (c.fecha_exp IS NULL OR c.fecha_exp>=NOW())
    UNION ALL
    SELECT CONCAT('aviso-',a.id),a.titulo,a.contenido,DATE_FORMAT(a.fecha_pub,'%Y-%m-%dT%H:%i:%s'),
      CONCAT_WS(' ',u.nombre,u.apellidos),IF(a.tipo='urgente','urgente','informativo')
    FROM avisos a JOIN usuarios u ON u.id=a.id_autor
    WHERE a.activo=1 AND a.visible_para IN ('todos',?) AND a.fecha_pub<=NOW()
    ORDER BY date DESC,id DESC
  `, [audience, audience]);
  return rows;
}
