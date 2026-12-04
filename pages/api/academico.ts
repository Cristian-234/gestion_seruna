import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { ZodError } from 'zod';
import { getConnection } from '@/lib/db';
import { requireAdmin } from '@/lib/session';
import { academicAction, academicId, academicYear, matchesLevel } from '@/lib/academico';

class AcademicError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}
const conflict = (message: string) => new AcademicError(409, message);
const invalid = (message: string) => new AcademicError(400, message);
const queryNumber = (value: unknown) => typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : undefined;
type Action = ReturnType<typeof academicAction.parse>;

async function catalog(conn: PoolConnection, res: NextApiResponse) {
  const [areas] = await conn.query<RowDataPacket[]>(`
    SELECT a.id,a.codigo_siagie,a.nombre,a.nivel,a.activo,a.orden_display,
      EXISTS(SELECT 1 FROM cursos c WHERE c.id_area=a.id) AS en_uso,
      (SELECT COUNT(*) FROM capacidades_area p WHERE p.id_area=a.id AND p.activo=1) AS capacidades
    FROM areas_curriculares a ORDER BY a.orden_display,a.nombre,a.id
  `);
  const [sections] = await conn.query<RowDataPacket[]>(`SELECT id,nivel,grado,seccion,activo
    FROM grados_secciones WHERE nivel IN ('primaria','secundaria') ORDER BY nivel,grado,seccion`);
  const [teachers] = await conn.query<RowDataPacket[]>(`
    SELECT p.id,CONCAT_WS(' ',p.apellido_paterno,p.apellido_materno,p.nombre) AS nombre,p.especialidad
    FROM v_profesores_activos p JOIN usuarios u ON u.id=p.id_usuario
    WHERE u.rol='docente' ORDER BY nombre,p.id
  `);
  const [years] = await conn.query<RowDataPacket[]>('SELECT anio,activo FROM anio_escolar_config ORDER BY activo DESC,anio DESC');
  res.json({ areas, sections, teachers, years });
}

async function courses(conn: PoolConnection, req: NextApiRequest, res: NextApiResponse) {
  const section = academicId.parse(queryNumber(req.query.seccion));
  const year = academicYear.parse(queryNumber(req.query.anio));
  const [rows] = await conn.execute<RowDataPacket[]>(`
    SELECT c.id,c.id_area,c.id_grado_seccion,c.anio,c.nombre,c.descripcion,c.activo,c.id_profesor,
      a.nombre AS area,a.codigo_siagie,
      IF(p.id IS NULL,NULL,CONCAT_WS(' ',p.apellido_paterno,p.apellido_materno,p.nombre)) AS profesor,
      IF(p.id IS NOT NULL AND p.activo=1 AND p.deleted_at IS NULL AND u.activo=1
        AND u.deleted_at IS NULL AND u.rol='docente',1,0) AS profesor_disponible
    FROM cursos c JOIN areas_curriculares a ON a.id=c.id_area
    JOIN grados_secciones s ON s.id=c.id_grado_seccion
    LEFT JOIN profesores p ON p.id=c.id_profesor LEFT JOIN usuarios u ON u.id=p.id_usuario
    WHERE c.id_grado_seccion=? AND c.anio=? AND s.nivel IN ('primaria','secundaria')
    ORDER BY a.orden_display,a.nombre,c.id
  `, [section, year]);
  res.json({ courses: rows });
}

async function saveArea(conn: PoolConnection, v: Extract<Action, { action: 'area' }>) {
  const code = v.codigo_siagie.toUpperCase();
  if (v.id) {
    const [rows] = await conn.execute<RowDataPacket[]>('SELECT codigo_siagie,nivel FROM areas_curriculares WHERE id=? FOR UPDATE', [v.id]);
    if (!rows[0]) throw new AcademicError(404, 'Área curricular no encontrada.');
    if (rows[0].codigo_siagie !== code || rows[0].nivel !== v.nivel) {
      const [linked] = await conn.execute<RowDataPacket[]>('SELECT id FROM cursos WHERE id_area=? LIMIT 1', [v.id]);
      if (linked.length) throw conflict('No se puede cambiar el código SIAGIE ni el nivel de un área que ya tiene cursos.');
    }
  }
  const fields = 'codigo_siagie=?,nombre=?,nivel=?,orden_display=?,activo=?';
  const args = [code, v.nombre, v.nivel, v.orden_display, +v.activo];
  const [result] = v.id
    ? await conn.execute<ResultSetHeader>(`UPDATE areas_curriculares SET ${fields} WHERE id=?`, [...args, v.id])
    : await conn.execute<ResultSetHeader>(`INSERT INTO areas_curriculares SET ${fields}`, args);
  return { id: v.id ?? result.insertId, created: !v.id };
}

async function validateCourse(conn: PoolConnection, area: number, section: number, teacher: number | null) {
  // Shared locks keep the catalogue and active teacher stable through the write.
  const [areas] = await conn.execute<RowDataPacket[]>('SELECT nivel,activo FROM areas_curriculares WHERE id=? FOR SHARE', [area]);
  const [sections] = await conn.execute<RowDataPacket[]>('SELECT nivel,activo FROM grados_secciones WHERE id=? FOR SHARE', [section]);
  const a = areas[0], s = sections[0];
  if (!a?.activo || !s?.activo || !['primaria', 'secundaria'].includes(s.nivel)) throw conflict('El área o la sección no está activa.');
  if (!matchesLevel(a.nivel, s.nivel)) throw invalid('El área curricular no corresponde al nivel de la sección.');
  if (teacher !== null) {
    const [teachers] = await conn.execute<RowDataPacket[]>(`
      SELECT p.id FROM profesores p JOIN usuarios u ON u.id=p.id_usuario
      WHERE p.id=? AND p.activo=1 AND p.deleted_at IS NULL AND u.activo=1 AND u.deleted_at IS NULL AND u.rol='docente'
      FOR SHARE
    `, [teacher]);
    if (!teachers.length) throw conflict('Seleccione un docente con perfil y cuenta activos.');
  }
}

async function saveCourse(conn: PoolConnection, v: Exclude<Action, { action: 'area' }>) {
  if (v.action === 'curso') {
    const [years] = await conn.execute<RowDataPacket[]>('SELECT anio FROM anio_escolar_config WHERE anio=? FOR SHARE', [v.anio]);
    if (!years.length) throw invalid('Seleccione un año escolar configurado.');
    await validateCourse(conn, v.id_area, v.id_grado_seccion, v.id_profesor);
    const [result] = await conn.execute<ResultSetHeader>(`
      INSERT INTO cursos (id_area,id_grado_seccion,anio,id_profesor,nombre,descripcion) VALUES (?,?,?,?,?,?)
    `, [v.id_area, v.id_grado_seccion, v.anio, v.id_profesor, v.nombre, v.descripcion || null]);
    return { id: result.insertId, created: true };
  }
  const [rows] = await conn.execute<RowDataPacket[]>(`
    SELECT c.id_area,c.id_grado_seccion,c.id_profesor FROM cursos c
    JOIN grados_secciones s ON s.id=c.id_grado_seccion
    WHERE c.id=? AND s.nivel IN ('primaria','secundaria') FOR UPDATE OF c
  `, [v.id]);
  const c = rows[0];
  if (!c) throw new AcademicError(404, 'Curso no encontrado.');
  if (!v.activo && v.id_profesor !== c.id_profesor && v.id_profesor !== null) throw invalid('Reactive el curso antes de asignar un docente.');
  if (v.activo) await validateCourse(conn, c.id_area, c.id_grado_seccion, v.id_profesor);
  await conn.execute('UPDATE cursos SET nombre=?,descripcion=?,activo=?,id_profesor=? WHERE id=?',
    [v.nombre, v.descripcion || null, +v.activo, v.id_profesor, v.id]);
  return { id: v.id, created: false };
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    res.status(405).json({ error: 'Método no permitido.' });
    return;
  }
  let conn: PoolConnection | undefined;
  try {
    conn = await getConnection();
    if (!await requireAdmin(conn, req, res)) return;
    if (req.method === 'GET') {
      if (req.query.seccion !== undefined || req.query.anio !== undefined) await courses(conn, req, res);
      else await catalog(conn, res);
      return;
    }
    const input = academicAction.parse(req.body);
    await conn.beginTransaction();
    const result = input.action === 'area' ? await saveArea(conn, input) : await saveCourse(conn, input);
    await conn.commit();
    res.status(result.created ? 201 : 200).json({ id: result.id });
  } catch (error) {
    await conn?.rollback().catch(() => undefined);
    if (error instanceof AcademicError) res.status(error.status).json({ error: error.message });
    else if (error instanceof ZodError) res.status(400).json({ error: error.issues[0]?.message ?? 'Datos inválidos.' });
    else if (error && typeof error === 'object' && 'code' in error && error.code === 'ER_DUP_ENTRY') {
      res.status(409).json({ error: 'El código SIAGIE o el curso para esa área, sección y año ya existe.' });
    } else {
      console.error('Error en académico:', error instanceof Error ? error.name : 'operación fallida');
      res.status(500).json({ error: 'No se pudo guardar la gestión académica.' });
    }
  } finally { conn?.release(); }
}
