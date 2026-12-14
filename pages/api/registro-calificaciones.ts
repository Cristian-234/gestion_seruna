import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { ZodError } from 'zod';
import { getConnection } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { gradeId, sheetSchema, saveGradesSchema, requiresConclusion, type GradebookRow, type Mark } from '@/lib/gradebook';

class GradebookError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}
const paramsNumber = (value: unknown) => typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : undefined;
type Sheet = ReturnType<typeof sheetSchema.parse>;
type Course = RowDataPacket & { id: number; id_area: number; id_grado_seccion: number; anio: number; nivel: string; habilitado: number };
type Enrollment = RowDataPacket & Omit<GradebookRow, 'editable'> & { id_nota: number | null };

const courseJoins = `FROM cursos c JOIN grados_secciones s ON s.id=c.id_grado_seccion
  JOIN areas_curriculares a ON a.id=c.id_area LEFT JOIN anio_escolar_config y ON y.anio=c.anio`;
const enabled = "(c.activo=1 AND s.activo=1 AND a.activo=1 AND COALESCE(y.activo,0)=1)";

async function courseForTeacher(conn: PoolConnection, id: number, teacher: number, lock: boolean) {
  if (lock) {
    const [assigned] = await conn.execute<RowDataPacket[]>(
      'SELECT id FROM cursos WHERE id=? AND id_profesor=? FOR UPDATE', [id, teacher]);
    if (!assigned.length) throw new GradebookError(404, 'Curso no disponible para este docente.');
  }
  const [rows] = await conn.execute<Course[]>(`
    SELECT c.id,c.id_area,c.id_grado_seccion,c.anio,s.nivel,${enabled} AS habilitado
    ${courseJoins} WHERE c.id=? AND c.id_profesor=? AND s.nivel IN ('primaria','secundaria')
  `, [id, teacher]);
  if (!rows[0]) throw new GradebookError(404, 'Curso no disponible para este docente.');
  return rows[0];
}

async function capabilities(conn: PoolConnection, course: Course) {
  const [rows] = await conn.execute<RowDataPacket[]>(`
    SELECT id,codigo,nombre,orden FROM capacidades_area WHERE id_area=? AND activo=1 ORDER BY orden,id
  `, [course.id_area]);
  return rows;
}

async function validateCapability(conn: PoolConnection, course: Course, id: number, lock: boolean) {
  const [rows] = await conn.execute<RowDataPacket[]>(`
    SELECT id FROM capacidades_area WHERE id=? AND id_area=? AND activo=1 ${lock ? 'LOCK IN SHARE MODE' : ''}
  `, [id, course.id_area]);
  if (!rows.length) throw new GradebookError(404, 'La capacidad no pertenece al área del curso o está inactiva.');
}

function canEdit(course: Course, row: Enrollment, term: number) {
  return !!course.habilitado && row.estado === 'activo' && (row.bimestre_ingreso === null || row.bimestre_ingreso <= term);
}

async function enrollments(conn: PoolConnection, course: Course, v: Sheet, selected?: number[]) {
  const restriction = selected ? `AND m.id IN (${selected.map(() => '?').join(',')})` : '';
  const [rows] = await conn.execute<Enrollment[]>(`
    SELECT m.id AS matricula,m.estado,m.bimestre_ingreso,g.id AS id_nota,g.nota,g.conclusion_desc,
      CONCAT_WS(' ',e.apellido_paterno,e.apellido_materno,e.nombre) AS nombre
    FROM matriculas m JOIN estudiantes e ON e.id=m.id_estudiante AND e.deleted_at IS NULL
    LEFT JOIN calificaciones g ON g.id_matricula=m.id AND g.id_capacidad=? AND g.bimestre=?
    WHERE m.id_grado_seccion=? AND m.anio=? ${restriction}
    ORDER BY e.apellido_paterno,e.apellido_materno,e.nombre,m.id ${selected ? 'FOR UPDATE' : ''}
  `, [v.capacidad, v.bimestre, course.id_grado_seccion, course.anio, ...(selected ?? [])]);
  return rows;
}

function sheetRows(rows: Enrollment[], course: Course, bimestre: number) {
  return rows.map((row) => ({
    matricula: row.matricula, nombre: row.nombre, estado: row.estado, bimestre_ingreso: row.bimestre_ingreso,
    nota: row.nota, conclusion_desc: row.conclusion_desc, editable: canEdit(course, row, bimestre),
  }));
}

async function coursesForTeacher(conn: PoolConnection, teacher: number) {
  const [courses] = await conn.execute<(RowDataPacket & { id: number })[]>(`
    SELECT c.id,c.nombre,c.anio,s.nivel,s.grado,s.seccion,${enabled} AS activo
    ${courseJoins} WHERE c.id_profesor=? AND s.nivel IN ('primaria','secundaria')
    ORDER BY COALESCE(y.activo,0) DESC,c.anio DESC,s.nivel,s.grado,s.seccion,c.nombre,c.id
  `, [teacher]);
  return courses;
}

async function read(conn: PoolConnection, req: NextApiRequest, res: NextApiResponse, teacher: number) {
  if (req.query.vista === 'planilla') {
    const selected = req.query.curso === undefined ? undefined : gradeId.parse(paramsNumber(req.query.curso));
    const selectedCapability = req.query.capacidad === undefined ? undefined : gradeId.parse(paramsNumber(req.query.capacidad));
    const bimestre = req.query.bimestre === undefined ? 1 : paramsNumber(req.query.bimestre);
    if (!bimestre || bimestre < 1 || bimestre > 4) throw new GradebookError(400, 'El bimestre no es válido.');
    const courses = await coursesForTeacher(conn, teacher);
    const courseId = selected ?? courses[0]?.id;
    if (!courseId) { res.json({ courses, capacidades: [], rows: [] }); return; }
    const course = await courseForTeacher(conn, courseId, teacher, false);
    const capacidades = await capabilities(conn, course);
    const capacidad = selectedCapability ?? capacidades[0]?.id;
    if (selectedCapability !== undefined && !capacidades.some(item => item.id === selectedCapability)) {
      throw new GradebookError(404, 'La capacidad no pertenece al área del curso o está inactiva.');
    }
    const rows = capacidad === undefined ? [] :
      sheetRows(await enrollments(conn, course, { curso: courseId, capacidad, bimestre }), course, bimestre);
    res.json({ courses, capacidades, rows });
    return;
  }
  if (req.query.curso === undefined && req.query.capacidad === undefined && req.query.bimestre === undefined) {
    res.json({ courses: await coursesForTeacher(conn, teacher) });
    return;
  }
  const courseId = gradeId.parse(paramsNumber(req.query.curso));
  if (req.query.capacidad === undefined && req.query.bimestre === undefined) {
    const course = await courseForTeacher(conn, courseId, teacher, false);
    res.json({ capacidades: await capabilities(conn, course) });
    return;
  }
  const v = sheetSchema.parse({ curso: courseId, capacidad: paramsNumber(req.query.capacidad), bimestre: paramsNumber(req.query.bimestre) });
  const course = await courseForTeacher(conn, courseId, teacher, false);
  await validateCapability(conn, course, v.capacidad, false);
  res.json({ rows: sheetRows(await enrollments(conn, course, v), course, v.bimestre) });
}

function unchanged(before: Mark, after: Mark) {
  return before.nota === after.nota && (before.conclusion_desc?.trim() || null) === after.conclusion_desc;
}

async function write(conn: PoolConnection, req: NextApiRequest, res: NextApiResponse, teacher: number) {
  const v = saveGradesSchema.parse(req.body);
  await conn.query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
  await conn.beginTransaction();
  const course = await courseForTeacher(conn, v.curso, teacher, true);
  if (!course.habilitado) throw new GradebookError(409, 'Este curso está en solo lectura.');
  await validateCapability(conn, course, v.capacidad, true);
  const rows = await enrollments(conn, course, v, v.cambios.map((row) => row.matricula));
  const byId = new Map(rows.map((row) => [row.matricula, row]));
  for (const change of v.cambios) {
    const current = byId.get(change.matricula);
    if (!current || !canEdit(course, current, v.bimestre)) {
      throw new GradebookError(409, 'Una matrícula no pertenece a la planilla editable de este período.');
    }
    if (!unchanged(current, change.anterior)) {
      throw new GradebookError(409, 'La planilla cambió en otra sesión. Recárguela antes de guardar.');
    }
    if (requiresConclusion(course.nivel, change.nota) && !change.conclusion_desc) {
      throw new GradebookError(400, `Falta la conclusión descriptiva para la nota ${change.nota} de ${current.nombre}.`);
    }
  }
  let guardadas = 0;
  for (const change of v.cambios) {
    const old = byId.get(change.matricula)!;
    if (unchanged(old, change)) continue;
    if (old.id_nota === null) {
      await conn.execute(`INSERT INTO calificaciones (id_matricula,id_capacidad,bimestre,nota,conclusion_desc,id_docente_registro)
        VALUES (?,?,?,?,?,?)`, [change.matricula, v.capacidad, v.bimestre, change.nota, change.conclusion_desc, teacher]);
    } else {
      const [history] = await conn.execute<RowDataPacket[]>(
        'SELECT COALESCE(MAX(id),0) AS ultimo FROM historial_calificaciones WHERE id_calificacion=?', [old.id_nota]);
      await conn.execute('UPDATE calificaciones SET nota=?,conclusion_desc=?,id_docente_registro=? WHERE id=?',
        [change.nota, change.conclusion_desc, teacher, old.id_nota]);
      // Keep the trigger's entry when present; it can miss NULL or collation-equivalent changes.
      await conn.execute(`INSERT INTO historial_calificaciones
        (id_calificacion,nota_anterior,nota_nueva,conclusion_ant,conclusion_nueva,id_docente)
        SELECT ?,?,?,?,?,? WHERE NOT EXISTS (
          SELECT 1 FROM historial_calificaciones WHERE id_calificacion=? AND id>?
        )`, [old.id_nota, old.nota, change.nota, old.conclusion_desc, change.conclusion_desc, teacher, old.id_nota, history[0].ultimo]);
    }
    guardadas++;
  }
  await conn.commit();
  res.json({ guardadas });
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET' && req.method !== 'PUT') {
    res.setHeader('Allow', 'GET, PUT');
    res.status(405).json({ error: 'Método no permitido.' });
    return;
  }
  let conn: PoolConnection | undefined;
  try {
    conn = await getConnection();
    const user = await getSessionUser(conn, req);
    if (!user) { res.status(401).json({ error: 'Sesión inválida o expirada.' }); return; }
    if (user.rol !== 'docente' || user.profile_id === null) {
      res.status(403).json({ error: 'Se requiere un perfil de docente activo.' });
      return;
    }
    if (req.method === 'GET') await read(conn, req, res, user.profile_id);
    else await write(conn, req, res, user.profile_id);
  } catch (error) {
    await conn?.rollback().catch(() => undefined);
    if (error instanceof GradebookError) res.status(error.status).json({ error: error.message });
    else if (error instanceof ZodError) res.status(400).json({ error: error.issues[0]?.message ?? 'Datos inválidos.' });
    else if (error && typeof error === 'object' && 'code' in error &&
      ['ER_DUP_ENTRY', 'ER_LOCK_DEADLOCK', 'ER_LOCK_WAIT_TIMEOUT'].includes(String(error.code))) {
      res.status(409).json({ error: 'La planilla está cambiando. Recárguela antes de volver a guardar.' });
    } else {
      console.error('Error en registro de calificaciones:', error instanceof Error ? error.name : 'operación fallida');
      res.status(500).json({ error: 'No se pudo completar el registro de calificaciones.' });
    }
  } finally { conn?.release(); }
}
