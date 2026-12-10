import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { ZodError, z } from 'zod';
import { getConnection } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { recordAction, recordId, type StudentRecordEnrollment } from '@/lib/student-records';

class RecordError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}
const dateLima = '(UTC_TIMESTAMP() - INTERVAL 5 HOUR)';
const formatted = (column: string) => `DATE_FORMAT(${column},'%Y-%m-%d %H:%i')`;
const studentFrom = `FROM matriculas m JOIN estudiantes e ON e.id=m.id_estudiante AND e.deleted_at IS NULL
  JOIN grados_secciones s ON s.id=m.id_grado_seccion
  LEFT JOIN anio_escolar_config y ON y.anio=m.anio`;
const scope = "s.nivel IN ('primaria','secundaria')";
const levels = "(m.estado='activo' AND s.activo=1 AND COALESCE(y.activo,0)=1)";
const columns = `m.id,m.anio,m.estado,m.bimestre_ingreso,${levels} AS habilitado,
  DATE_FORMAT(m.fecha_matricula,'%Y-%m-%d') AS fecha_matricula,
  e.dni,CONCAT_WS(' ',e.apellido_paterno,e.apellido_materno,e.nombre) AS nombre,s.nivel,s.grado,s.seccion`;
const teacherFilter = `EXISTS(SELECT 1 FROM cursos c JOIN areas_curriculares a ON a.id=c.id_area
  WHERE c.id_profesor=? AND c.id_grado_seccion=m.id_grado_seccion AND c.anio=m.anio AND c.activo=1 AND a.activo=1)`;
const author = "IF(p.id IS NULL,NULL,CONCAT_WS(' ',p.apellido_paterno,p.apellido_materno,p.nombre)) AS docente";
type EnrollmentRow = RowDataPacket & Omit<StudentRecordEnrollment, 'editable'> & {
  habilitado: number; bimestre_ingreso: number | null; fecha_matricula: string; id_grado_seccion: number;
};

async function enrollment(conn: PoolConnection, id: number, teacher: number | null, lock: boolean) {
  if (lock) {
    // Keep the write lock on the enrollment, without locking the joined school settings.
    const [locked] = await conn.execute<RowDataPacket[]>('SELECT id FROM matriculas WHERE id=? FOR UPDATE', [id]);
    if (!locked.length) throw new RecordError(404, 'No se encontró la matrícula en sus secciones.');
  }
  const [rows] = await conn.execute<EnrollmentRow[]>(`
    SELECT ${columns}, m.id_grado_seccion ${studentFrom}
    WHERE m.id=? AND ${scope} ${teacher !== null && !lock ? 'AND ' + teacherFilter : ''}
  `, teacher !== null && !lock ? [id, teacher] : [id]);
  const row = rows[0];
  if (!row) throw new RecordError(404, 'No se encontró la matrícula en sus secciones.');
  if (lock && teacher !== null) {
    const [assigned] = await conn.execute<RowDataPacket[]>(`
      SELECT c.id FROM cursos c JOIN areas_curriculares a ON a.id=c.id_area
      WHERE c.id_profesor=? AND c.id_grado_seccion=? AND c.anio=? AND c.activo=1 AND a.activo=1
      LIMIT 1 LOCK IN SHARE MODE
    `, [teacher, row.id_grado_seccion, row.anio]);
    if (!assigned.length) throw new RecordError(404, 'No se encontró la matrícula en sus secciones.');
  }
  return { ...row, editable: !!row.habilitado };
}

async function read(conn: PoolConnection, req: NextApiRequest, res: NextApiResponse, teacher: number | null) {
  if (req.query.matricula !== undefined) {
    const id = recordId.parse(typeof req.query.matricula === 'string' ? Number(req.query.matricula) : null);
    const alumno = await enrollment(conn, id, teacher, false);
    const own = teacher === null ? '' : 'AND r.id_docente=?';
    const args = teacher === null ? [id] : [id, teacher];
    const [observaciones] = await conn.execute<RowDataPacket[]>(`
      SELECT r.id,r.tipo,r.bimestre,r.contenido,r.visible_apoderado,${formatted('r.created_at')} AS fecha,${author}
      FROM observaciones_estudiantes r LEFT JOIN profesores p ON p.id=r.id_docente
      WHERE r.id_matricula=? ${own} ORDER BY r.created_at DESC,r.id DESC
    `, args);
    const [incidencias] = await conn.execute<RowDataPacket[]>(`
      SELECT r.id,r.tipo,r.nivel_gravedad,r.descripcion,r.medida_tomada,r.observacion_seguim,
        r.notificado_apoderado,${formatted('r.fecha_notif_apo')} AS fecha_notif_apo,DATE_FORMAT(r.fecha_incidencia,'%Y-%m-%d') AS fecha,${author}
      FROM incidencias_estudiantes r LEFT JOIN profesores p ON p.id=r.id_docente
      WHERE r.id_matricula=? ${own} ORDER BY r.fecha_incidencia DESC,r.id DESC
    `, args);
    res.json({ alumno, observaciones, incidencias });
    return;
  }
  const [years] = await conn.query<RowDataPacket[]>('SELECT anio,activo FROM anio_escolar_config ORDER BY activo DESC,anio DESC');
  const anio = req.query.anio === undefined ? years[0]?.anio ?? null
    : z.string().regex(/^\d{4}$/).transform(Number).pipe(z.number().int().min(1901).max(2155)).parse(req.query.anio);
  const q = z.string().trim().max(100).parse(req.query.q ?? '');
  const needle = '%' + q.replace(/[!%_]/g, '!$&') + '%';
  const [students] = await conn.execute<EnrollmentRow[]>(`
    SELECT ${columns} ${studentFrom}
    WHERE m.anio=? AND ${scope} ${teacher === null ? '' : 'AND ' + teacherFilter}
      AND (e.dni LIKE ? ESCAPE '!' OR CONCAT_WS(' ',e.nombre,e.apellido_paterno,e.apellido_materno) LIKE ? ESCAPE '!'
        OR CONCAT_WS(' ',e.apellido_paterno,e.apellido_materno,e.nombre) LIKE ? ESCAPE '!')
    ORDER BY nombre,m.id LIMIT 50
  `, [anio, ...(teacher === null ? [] : [teacher]), needle, needle, needle]);
  res.json({ students: students.map((row) => ({ ...row, editable: !!row.habilitado })), years, anio });
}

async function write(conn: PoolConnection, req: NextApiRequest, res: NextApiResponse, teacher: number | null) {
  const v = recordAction.parse(req.body);
  if (v.action === 'seguimiento') {
    if (teacher !== null) throw new RecordError(403, 'El seguimiento corresponde a administración.');
    const [result] = await conn.execute<ResultSetHeader>(`
      UPDATE incidencias_estudiantes i JOIN matriculas m ON m.id=i.id_matricula
      JOIN grados_secciones s ON s.id=m.id_grado_seccion JOIN estudiantes e ON e.id=m.id_estudiante
      SET i.medida_tomada=?,i.observacion_seguim=?,
        i.fecha_notif_apo=IF(?,COALESCE(i.fecha_notif_apo,${dateLima}),NULL),i.notificado_apoderado=?
      WHERE i.id=? AND ${scope} AND e.deleted_at IS NULL
    `, [v.medida || null, v.seguimiento || null, +v.notificado, +v.notificado, v.id]);
    if (!result.affectedRows) throw new RecordError(404, 'Incidencia no encontrada.');
    res.json({ ok: true });
    return;
  }

  await conn.beginTransaction();
  const student = await enrollment(conn, v.matricula, teacher, true);
  if (!student.editable) throw new RecordError(409, 'La matrícula está en solo lectura.');
  if (v.action === 'observacion') {
    if (v.bimestre !== null && student.bimestre_ingreso !== null && v.bimestre < student.bimestre_ingreso) {
      throw new RecordError(400, 'El bimestre no puede preceder al ingreso del estudiante.');
    }
    const [created] = await conn.execute<ResultSetHeader>(`
      INSERT INTO observaciones_estudiantes (id_matricula,id_docente,bimestre,tipo,contenido,visible_apoderado)
      VALUES (?,?,?,?,?,?)
    `, [v.matricula, teacher, v.bimestre, v.tipo, v.contenido, +v.visible_apoderado]);
    await conn.commit();
    res.status(201).json({ id: created.insertId });
    return;
  }
  const [rows] = await conn.query<RowDataPacket[]>(`SELECT DATE_FORMAT(${dateLima},'%Y-%m-%d') AS hoy`);
  const today: string = rows[0].hoy;
  if (today < student.fecha_matricula || (v.fecha && (v.fecha < student.fecha_matricula || v.fecha > today || Number(v.fecha.slice(0, 4)) !== student.anio))) {
    throw new RecordError(400, 'La fecha debe estar entre la matrícula y hoy, dentro del año escolar.');
  }
  if (!v.fecha && Number(today.slice(0, 4)) !== student.anio) throw new RecordError(400, 'Indique una fecha del año escolar.');
  const [created] = await conn.execute<ResultSetHeader>(`
    INSERT INTO incidencias_estudiantes (id_matricula,id_docente,tipo,nivel_gravedad,descripcion,medida_tomada,fecha_incidencia)
    VALUES (?,?,?,?,?,?,COALESCE(?,${dateLima}))
  `, [v.matricula, teacher, v.tipo, v.gravedad, v.descripcion, v.medida || null, v.fecha]);
  await conn.commit();
  res.status(201).json({ id: created.insertId });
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
    const user = await getSessionUser(conn, req);
    if (!user) { res.status(401).json({ error: 'Sesión inválida o expirada.' }); return; }
    if (user.rol !== 'admin' && (user.rol !== 'docente' || user.profile_id === null)) {
      res.status(403).json({ error: 'Se requiere acceso administrativo o docente.' });
      return;
    }
    const teacher = user.rol === 'docente' ? user.profile_id : null;
    if (req.method === 'GET') await read(conn, req, res, teacher);
    else await write(conn, req, res, teacher);
  } catch (error) {
    await conn?.rollback().catch(() => undefined);
    const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
    if (error instanceof RecordError) res.status(error.status).json({ error: error.message });
    else if (error instanceof ZodError) res.status(400).json({ error: error.issues[0]?.message ?? 'Datos inválidos.' });
    else if (code === 'ER_LOCK_DEADLOCK' || code === 'ER_LOCK_WAIT_TIMEOUT') {
      res.status(409).json({ error: 'Hay otra operación en curso. Vuelva a intentar guardar.' });
    } else {
      console.error('Error en convivencia escolar:', code ?? (error instanceof Error ? error.name : 'operación fallida'));
      res.status(500).json({ error: 'No se pudo completar la operación de convivencia.' });
    }
  } finally { conn?.release(); }
}
