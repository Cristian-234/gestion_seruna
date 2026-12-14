import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { ZodError } from 'zod';
import { getConnection } from '@/lib/db';
import { requireAdmin } from '@/lib/session';
import { academicAction, academicId, academicYear, matchesLevel } from '@/lib/academico';
import { overlaps, weekdays, type ScheduleBlock } from '@/lib/school-schedule';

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
  const [blocks] = await conn.execute<(RowDataPacket & ScheduleBlock & { id_curso: number })[]>(`
    SELECT h.id_curso,h.dia,TIME_FORMAT(h.hora_inicio,'%H:%i') AS hora_inicio,
      TIME_FORMAT(h.hora_fin,'%H:%i') AS hora_fin
    FROM horarios_curso h JOIN cursos c ON c.id=h.id_curso
    WHERE c.id_grado_seccion=? AND c.anio=? ORDER BY h.dia,h.hora_inicio
  `, [section, year]);
  const byCourse = new Map<number, ScheduleBlock[]>();
  for (const { id_curso, dia, hora_inicio, hora_fin } of blocks) {
    const courseBlocks = byCourse.get(id_curso) ?? [];
    courseBlocks.push({ dia, hora_inicio, hora_fin });
    byCourse.set(id_curso, courseBlocks);
  }
  res.json({ courses: rows.map((row) => ({ ...row, bloques: byCourse.get(row.id) ?? [] })) });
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

async function listCapabilities(conn: PoolConnection, req: NextApiRequest, res: NextApiResponse) {
  const area = academicId.parse(queryNumber(req.query.area));
  const [areas] = await conn.execute<RowDataPacket[]>('SELECT id FROM areas_curriculares WHERE id=?', [area]);
  if (!areas.length) throw new AcademicError(404, 'Área curricular no encontrada.');
  const [rows] = await conn.execute<RowDataPacket[]>(`
    SELECT p.id,p.codigo,p.nombre,p.orden,p.activo,
      EXISTS(SELECT 1 FROM calificaciones n WHERE n.id_capacidad=p.id) AS en_uso
    FROM capacidades_area p WHERE p.id_area=? ORDER BY p.orden,p.id
  `, [area]);
  res.json({ capacidades: rows });
}

async function saveCapability(conn: PoolConnection, v: Extract<Action, { action: 'capacidad' }>) {
  const [areas] = await conn.execute<RowDataPacket[]>('SELECT id FROM areas_curriculares WHERE id=? FOR UPDATE', [v.id_area]);
  if (!areas.length) throw new AcademicError(404, 'Área curricular no encontrada.');
  const code = v.codigo.toUpperCase();
  if (v.id) {
    const [rows] = await conn.execute<RowDataPacket[]>(
      'SELECT codigo,nombre FROM capacidades_area WHERE id=? AND id_area=? FOR UPDATE', [v.id, v.id_area]);
    const current = rows[0];
    if (!current) throw new AcademicError(404, 'Capacidad no encontrada en esta área.');
    if (current.codigo !== code || current.nombre !== v.nombre) {
      const [grades] = await conn.execute<RowDataPacket[]>('SELECT id FROM calificaciones WHERE id_capacidad=? LIMIT 1', [v.id]);
      if (grades.length) throw conflict('No se puede cambiar el código ni el nombre de una capacidad con calificaciones registradas.');
    }
  }
  const [duplicates] = await conn.execute<RowDataPacket[]>(`
    SELECT codigo=? AS mismo_codigo,orden=? AS mismo_orden FROM capacidades_area
    WHERE id_area=? AND id<>? AND (codigo=? OR orden=?)
  `, [code, v.orden, v.id_area, v.id ?? 0, code, v.orden]);
  if (duplicates.some((p) => p.mismo_codigo)) throw conflict('El código ya existe en esta área.');
  if (duplicates.some((p) => p.mismo_orden)) throw conflict('El orden ya está en uso en esta área.');
  const fields = 'codigo=?,nombre=?,orden=?,activo=?';
  const args = [code, v.nombre, v.orden, +v.activo];
  const [result] = v.id
    ? await conn.execute<ResultSetHeader>(`UPDATE capacidades_area SET ${fields} WHERE id=? AND id_area=?`, [...args, v.id, v.id_area])
    : await conn.execute<ResultSetHeader>(`INSERT INTO capacidades_area SET ${fields},id_area=?`, [...args, v.id_area]);
  return { id: v.id ?? result.insertId, created: !v.id };
}

async function validateCourse(conn: PoolConnection, area: number, section: number, teacher: number | null) {
  // Shared locks keep the catalogue and active teacher stable through the write.
  const [areas] = await conn.execute<RowDataPacket[]>('SELECT nivel,activo FROM areas_curriculares WHERE id=? LOCK IN SHARE MODE', [area]);
  const [sections] = await conn.execute<RowDataPacket[]>('SELECT nivel,activo FROM grados_secciones WHERE id=? LOCK IN SHARE MODE', [section]);
  const a = areas[0], s = sections[0];
  if (!a?.activo || !s?.activo || !['primaria', 'secundaria'].includes(s.nivel)) throw conflict('El área o la sección no está activa.');
  if (!matchesLevel(a.nivel, s.nivel)) throw invalid('El área curricular no corresponde al nivel de la sección.');
  if (teacher !== null) {
    const [teachers] = await conn.execute<RowDataPacket[]>(`
      SELECT p.id FROM profesores p JOIN usuarios u ON u.id=p.id_usuario
      WHERE p.id=? AND p.activo=1 AND p.deleted_at IS NULL AND u.activo=1 AND u.deleted_at IS NULL AND u.rol='docente'
      LOCK IN SHARE MODE
    `, [teacher]);
    if (!teachers.length) throw conflict('Seleccione un docente con perfil y cuenta activos.');
  }
}

async function lockScheduleYear(conn: PoolConnection, year: number) {
  // Serialize course and timetable writes for the same year, including writes to empty schedules.
  const [rows] = await conn.execute<RowDataPacket[]>('SELECT anio FROM anio_escolar_config WHERE anio=? FOR UPDATE', [year]);
  if (!rows.length) throw invalid('Seleccione un año escolar configurado.');
}

function validateBlockList(blocks: ScheduleBlock[]) {
  for (const [i, block] of blocks.entries()) {
    if (blocks.slice(0, i).some((other) => overlaps(block, other))) {
      throw conflict(`Hay bloques superpuestos de este curso el ${weekdays[block.dia - 1].toLowerCase()}.`);
    }
  }
}

async function validateSchedule(conn: PoolConnection, year: number, section: number, teacher: number | null,
  course: number, blocks: ScheduleBlock[]) {
  if (!blocks.length) return;
  const [existing] = await conn.execute<(RowDataPacket & ScheduleBlock &
    { nombre: string; id_grado_seccion: number })[]>(`
    SELECT c.nombre,c.id_grado_seccion,h.dia,TIME_FORMAT(h.hora_inicio,'%H:%i') AS hora_inicio,
      TIME_FORMAT(h.hora_fin,'%H:%i') AS hora_fin
    FROM cursos c JOIN horarios_curso h ON h.id_curso=c.id
    WHERE c.anio=? AND c.id<>? AND c.activo=1 AND (c.id_grado_seccion=? OR c.id_profesor=?)
    ORDER BY h.dia,h.hora_inicio,h.id
    FOR UPDATE
  `, [year, course, section, teacher]);
  for (const other of existing) {
    if (!blocks.some((block) => overlaps(block, other))) continue;
    const resource = other.id_grado_seccion === section ? 'La sección' : 'El docente';
    throw conflict(`${resource} ya tiene ${other.nombre} el ${weekdays[other.dia - 1].toLowerCase()} de ${other.hora_inicio} a ${other.hora_fin}.`);
  }
}

async function replaceBlocks(conn: PoolConnection, course: number, blocks: ScheduleBlock[]) {
  await conn.execute('DELETE FROM horarios_curso WHERE id_curso=?', [course]);
  if (blocks.length) {
    await conn.query('INSERT INTO horarios_curso (id_curso,dia,hora_inicio,hora_fin) VALUES ?',
      [blocks.map((block) => [course, block.dia, block.hora_inicio, block.hora_fin])]);
  }
}

async function saveCourse(conn: PoolConnection, v: Extract<Action, { action: 'curso' | 'editar_curso' }>) {
  if (v.bloques) validateBlockList(v.bloques);
  if (v.action === 'curso') {
    await lockScheduleYear(conn, v.anio);
    await validateCourse(conn, v.id_area, v.id_grado_seccion, v.id_profesor);
    await validateSchedule(conn, v.anio, v.id_grado_seccion, v.id_profesor, 0, v.bloques ?? []);
    const [result] = await conn.execute<ResultSetHeader>(`
      INSERT INTO cursos (id_area,id_grado_seccion,anio,id_profesor,nombre,descripcion) VALUES (?,?,?,?,?,?)
    `, [v.id_area, v.id_grado_seccion, v.anio, v.id_profesor, v.nombre, v.descripcion || null]);
    if (v.bloques?.length) await replaceBlocks(conn, result.insertId, v.bloques);
    return { id: result.insertId, created: true };
  }
  const [courseYears] = await conn.execute<RowDataPacket[]>('SELECT anio FROM cursos WHERE id=?', [v.id]);
  if (!courseYears.length) throw new AcademicError(404, 'Curso no encontrado.');
  await lockScheduleYear(conn, courseYears[0].anio);
  const [rows] = await conn.execute<RowDataPacket[]>(`
    SELECT c.id_area,c.id_grado_seccion,c.id_profesor,c.anio FROM cursos c
    WHERE c.id=? AND EXISTS (
      SELECT 1 FROM grados_secciones s WHERE s.id=c.id_grado_seccion AND s.nivel IN ('primaria','secundaria')
    ) FOR UPDATE
  `, [v.id]);
  const c = rows[0];
  if (!c) throw new AcademicError(404, 'Curso no encontrado.');
  if (!v.activo && v.id_profesor !== c.id_profesor && v.id_profesor !== null) throw invalid('Reactive el curso antes de asignar un docente.');
  if (v.activo) {
    await validateCourse(conn, c.id_area, c.id_grado_seccion, v.id_profesor);
    // Omitting bloques preserves existing rows, but reassignments and reactivations still check them.
    const blocks = v.bloques ?? (await conn.execute<(RowDataPacket & ScheduleBlock)[]>(`
      SELECT dia,TIME_FORMAT(hora_inicio,'%H:%i') AS hora_inicio,TIME_FORMAT(hora_fin,'%H:%i') AS hora_fin
      FROM horarios_curso WHERE id_curso=? FOR UPDATE
    `, [v.id]))[0];
    await validateSchedule(conn, c.anio, c.id_grado_seccion, v.id_profesor, v.id, blocks);
  }
  await conn.execute('UPDATE cursos SET nombre=?,descripcion=?,activo=?,id_profesor=? WHERE id=?',
    [v.nombre, v.descripcion || null, +v.activo, v.id_profesor, v.id]);
  if (v.bloques) await replaceBlocks(conn, v.id, v.bloques);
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
  let action: Action['action'] | undefined;
  try {
    conn = await getConnection();
    if (!await requireAdmin(conn, req, res)) return;
    if (req.method === 'GET') {
      if (req.query.area !== undefined) await listCapabilities(conn, req, res);
      else if (req.query.seccion !== undefined || req.query.anio !== undefined) await courses(conn, req, res);
      else await catalog(conn, res);
      return;
    }
    const input = academicAction.parse(req.body);
    action = input.action;
    await conn.beginTransaction();
    const result = input.action === 'area' ? await saveArea(conn, input)
      : input.action === 'capacidad' ? await saveCapability(conn, input) : await saveCourse(conn, input);
    await conn.commit();
    res.status(result.created ? 201 : 200).json({ id: result.id });
  } catch (error) {
    await conn?.rollback().catch(() => undefined);
    const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
    if (error instanceof AcademicError) res.status(error.status).json({ error: error.message });
    else if (error instanceof ZodError) res.status(400).json({ error: error.issues[0]?.message ?? 'Datos inválidos.' });
    else if (code === 'ER_NO_SUCH_TABLE') res.status(503).json({ error: 'El horario aún no está habilitado. Aplique la migración de horarios.' });
    else if (code === 'ER_LOCK_DEADLOCK' || code === 'ER_LOCK_WAIT_TIMEOUT') res.status(409).json({ error: 'Hay otra actualización en curso. Vuelva a guardar.' });
    else if (code === 'ER_DUP_ENTRY') {
      res.status(409).json({ error: action === 'area' ? 'El código SIAGIE ya existe.'
        : action === 'capacidad' ? 'El orden ya está en uso en esta área.'
        : 'Ya existe un curso para esa área, sección y año.' });
    } else {
      console.error('Error en académico:', action, code ?? (error instanceof Error ? error.name : 'operación fallida'));
      res.status(500).json({ error: 'No se pudo guardar la gestión académica.' });
    }
  } finally { conn?.release(); }
}
