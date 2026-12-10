import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { readStudentOverview } from '@/lib/student-overview';
import type { StudentGrade, StudentGrades } from '@/lib/student-grades';

const scope = "m.id_estudiante=? AND s.nivel IN ('primaria','secundaria') AND m.fecha_matricula<=DATE(UTC_TIMESTAMP()-INTERVAL 5 HOUR)";

async function studentGrades(conn: PoolConnection, id: number): Promise<StudentGrades> {
  const [years] = await conn.execute<(RowDataPacket & StudentGrades['years'][number])[]>(`
    SELECT m.anio,COALESCE(y.activo,0) AS activo
    FROM matriculas m JOIN grados_secciones s ON s.id=m.id_grado_seccion
    LEFT JOIN anio_escolar_config y ON y.anio=m.anio
    WHERE ${scope} ORDER BY activo DESC,m.anio DESC
  `, [id]);
  const [grades] = await conn.execute<(RowDataPacket & StudentGrade)[]>(`
    SELECT m.anio,n.bimestre,a.id AS id_area,COALESCE(c.nombre,a.nombre) AS curso,a.codigo_siagie,
      p.id AS id_capacidad,p.nombre AS capacidad,p.codigo AS codigo_capacidad,n.nota,n.conclusion_desc
    FROM matriculas m JOIN grados_secciones s ON s.id=m.id_grado_seccion
    JOIN calificaciones n ON n.id_matricula=m.id JOIN capacidades_area p ON p.id=n.id_capacidad
    JOIN areas_curriculares a ON a.id=p.id_area
    LEFT JOIN cursos c ON c.anio=m.anio AND c.id_grado_seccion=m.id_grado_seccion AND c.id_area=a.id
    WHERE ${scope} AND n.nota IS NOT NULL
    ORDER BY m.anio DESC,n.bimestre,a.orden_display,curso,a.id,p.orden,p.id
  `, [id]);
  return { years, grades };
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  await readStudentOverview(req, res, studentGrades);
}
