import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import type { SectionLevel } from '@/lib/academico';
import { getConnection } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { initialConfig } from '@/lib/config';
import { modularCodeLabels, type SchoolModularCodes } from '@/lib/school-modular-codes';
import type { PrintableGrade } from '@/lib/student-grade-print';

const numberParam = (min: number, max: number) => z.string().regex(/^\d{1,10}$/).transform(Number).pipe(z.number().int().min(min).max(max));
const idParam = numberParam(1, 4294967295);
const termParam = numberParam(1, 4);
const studentQuery = z.object({ anio: numberParam(1901, 2155), bimestre: termParam, area: idParam.optional() }).strict();
const guardianQuery = z.object({ matricula: idParam, bimestre: termParam.optional() }).strict();

type PrintRow = RowDataPacket & SchoolModularCodes & Omit<PrintableGrade, 'nota'> & {
  anio: number; nivel: SectionLevel; grado: number; seccion: string; nombre: string;
  nota: PrintableGrade['nota'] | null;
};

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ error: 'Método no permitido.' });
  }
  let conn: PoolConnection | undefined;
  try {
    conn = await getConnection();
    const user = await getSessionUser(conn, req);
    if (!user) return res.status(401).json({ error: 'Sesión inválida o expirada.' });
    const isStudent = user.rol === 'estudiante';
    if (user.profile_id === null || (!isStudent && user.rol !== 'apoderado')) {
      return res.status(403).json({ error: 'Esta consulta es para estudiantes o apoderados.' });
    }
    const filters = isStudent ? studentQuery.parse(req.query) : guardianQuery.parse(req.query);
    const studentScope = 'anio' in filters;
    const scope = studentScope
      ? 'm.id_estudiante=? AND m.anio=? AND m.fecha_matricula<=DATE(UTC_TIMESTAMP()-INTERVAL 5 HOUR)'
      : `m.id=? AND EXISTS (
          SELECT 1 FROM apoderado_estudiante ae
          JOIN usuarios ue ON ue.id=e.id_usuario AND ue.deleted_at IS NULL AND ue.rol='estudiante'
          WHERE ae.id_estudiante=e.id AND ae.id_apoderado=? AND ae.activo=1 AND ae.puede_ver_notas=1
        )`;
    const params = studentScope ? [user.profile_id, filters.anio] : [filters.matricula, user.profile_id];
    const term = filters.bimestre ?? null;
    const area = 'area' in filters ? filters.area ?? null : null;
    const courseName = studentScope ? 'COALESCE(c.nombre,a.nombre)' : 'a.nombre';
    const [rows] = await conn.execute<PrintRow[]>(`
      WITH permitida AS (
        SELECT m.id,m.anio,m.id_grado_seccion,s.nivel,s.grado,s.seccion,
          CONCAT_WS(' ',e.apellido_paterno,e.apellido_materno,e.nombre) AS nombre
        FROM matriculas m JOIN estudiantes e ON e.id=m.id_estudiante AND e.deleted_at IS NULL
        JOIN grados_secciones s ON s.id=m.id_grado_seccion AND s.nivel IN ('primaria','secundaria')
        WHERE ${scope}
      ), notas AS (
        SELECT n.bimestre,${courseName} AS curso,p.nombre AS capacidad,n.nota,n.conclusion_desc,
          a.orden_display,a.id AS id_area,p.orden,p.id AS id_capacidad
        FROM permitida m JOIN calificaciones n ON n.id_matricula=m.id
        JOIN capacidades_area p ON p.id=n.id_capacidad JOIN areas_curriculares a ON a.id=p.id_area
        LEFT JOIN cursos c ON c.anio=m.anio AND c.id_grado_seccion=m.id_grado_seccion AND c.id_area=a.id
        WHERE n.nota IS NOT NULL AND (? IS NULL OR n.bimestre=?) AND (? IS NULL OR a.id=?)
      )
      SELECT m.anio,m.nivel,m.grado,m.seccion,m.nombre,k.codigo_modular_primaria,k.codigo_modular_secundaria,
        n.bimestre,n.curso,n.capacidad,n.nota,n.conclusion_desc
      FROM permitida m LEFT JOIN configuracion_colegio k ON k.id=1 LEFT JOIN notas n ON TRUE
      ORDER BY n.bimestre,n.orden_display,n.curso,n.id_area,n.orden,n.id_capacidad
    `, [...params, term, term, area, area]);
    const record = rows[0];
    if (!record) return res.status(403).json({ error: 'No tiene permiso para imprimir las notas de esta matrícula.' });
    const notas = rows.flatMap(({ bimestre, curso, capacidad, nota, conclusion_desc }) =>
      nota === null ? [] : [{ bimestre, curso, capacidad, nota, conclusion_desc }]);
    if (!notas.length) return res.status(422).json({ error: 'No hay calificaciones registradas para esta selección.' });
    const { makeStudentGradePrint } = await import('@/lib/student-grade-print');
    const pdf = makeStudentGradePrint({ ...record, colegio: initialConfig.name,
      codigoModular: modularCodeLabels(record, record.nivel)[0], bimestre: filters.bimestre, notas });
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `inline; filename="consulta-notas-${record.anio}${term ? `-b${term}` : ''}.pdf"`);
    return res.status(200).send(pdf);
  } catch (error) {
    if (error instanceof z.ZodError) return res.status(400).json({ error: 'Revise los filtros de la consulta de notas.' });
    const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
    console.error('Error en la impresión de notas:', code ?? 'operación fallida');
    return res.status(500).json({ error: 'No se pudo preparar la consulta de notas.' });
  } finally { conn?.release(); }
}
