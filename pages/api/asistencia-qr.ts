import { createHash, randomBytes } from 'node:crypto';
import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { ZodError, z } from 'zod';
import { getConnection } from '@/lib/db';
import { requireAdmin } from '@/lib/session';
import { cardGroups, qrAction, type AttendanceMark, type CardGroup, type CardRow, type MarkType } from '@/lib/asistencia-qr';

class QrError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}
const fingerprint = (code: string) => createHash('sha256').update(code).digest('hex');
const studentFields = `e.id, CONCAT_WS(' ',e.apellido_paterno,e.apellido_materno,e.nombre) AS nombre,
  e.dni,s.nivel,s.grado,s.seccion,m.anio,s.id AS id_seccion,
  DATE_FORMAT(LEAST(y.fecha_fin_anio,CAST(CONCAT(m.anio,'-12-31') AS DATE)),'%Y-%m-%d') AS vence`;
const studentFrom = `FROM estudiantes e JOIN usuarios u ON u.id=e.id_usuario
  JOIN matriculas m ON m.id_estudiante=e.id JOIN anio_escolar_config y ON y.anio=m.anio
  JOIN grados_secciones s ON s.id=m.id_grado_seccion`;
const enrolled = `e.deleted_at IS NULL AND u.deleted_at IS NULL AND u.activo=1 AND u.rol='estudiante'
  AND y.activo=1 AND m.estado='activo' AND m.fecha_matricula<=CURDATE()
  AND s.activo=1 AND s.nivel IN ('primaria','secundaria')
  AND CURDATE() BETWEEN y.fecha_inicio_anio AND LEAST(y.fecha_fin_anio,CAST(CONCAT(m.anio,'-12-31') AS DATE))`;
const teacherFields = `p.id,CONCAT_WS(' ',p.apellido_paterno,p.apellido_materno,p.nombre) AS nombre,
  p.dni,NULL AS nivel,NULL AS grado,NULL AS seccion,YEAR(CURDATE()) AS anio,
  DATE_FORMAT(CURDATE(),'%Y-12-31') AS vence`;
const teacherFrom = 'FROM profesores p JOIN usuarios u ON u.id=p.id_usuario';
const activeTeacher = "p.activo=1 AND p.deleted_at IS NULL AND u.activo=1 AND u.deleted_at IS NULL AND u.rol='docente'";
const markTime = "DATE_FORMAT(r.hora_marcacion,'%H:%i:%s') AS hora,DATE_FORMAT(r.fecha,'%Y-%m-%d') AS fecha,r.tipo";
const markFields = `r.id,CONCAT_WS(' ',e.apellido_paterno,e.apellido_materno,e.nombre) AS nombre,s.nivel,s.grado,s.seccion,
  ${markTime},'estudiante' AS grupo`;
const markFrom = `FROM registros_asistencia r JOIN estudiantes e ON e.id=r.id_estudiante
  LEFT JOIN grados_secciones s ON s.id=r.id_grado_seccion`;
const teacherMarkFields = `r.id,CONCAT_WS(' ',p.apellido_paterno,p.apellido_materno,p.nombre) AS nombre,
  NULL AS nivel,NULL AS grado,NULL AS seccion,${markTime},'docente' AS grupo`;
const teacherMarkFrom = 'FROM asistencia_docentes r JOIN profesores p ON p.id=r.id_profesor';

async function lockProfile(conn: PoolConnection, group: CardGroup, id: number) {
  const table = group === 'docente' ? 'profesores' : 'estudiantes';
  const [rows] = await conn.execute<RowDataPacket[]>(`SELECT id FROM ${table} WHERE id=? FOR UPDATE`, [id]);
  return !!rows.length;
}

async function availableStudent(conn: PoolConnection, id: number) {
  // Match revocation's student-first order and lock enrollments without locking shared school rows.
  if (!await lockProfile(conn, 'estudiante', id)) throw new QrError(409, 'El estudiante no tiene una matrícula activa única y vigente.');
  await conn.execute('SELECT id FROM matriculas WHERE id_estudiante=? FOR UPDATE', [id]);
  const [rows] = await conn.execute<(RowDataPacket & CardRow & { id_seccion: number })[]>(`
    SELECT ${studentFields} ${studentFrom} WHERE e.id=? AND ${enrolled}
    ORDER BY y.anio DESC LIMIT 2
  `, [id]);
  if (rows.length !== 1) throw new QrError(409, 'El estudiante no tiene una matrícula activa única y vigente.');
  return rows[0];
}

async function availableTeacher(conn: PoolConnection, id: number) {
  if (await lockProfile(conn, 'docente', id)) {
    const [rows] = await conn.execute<(RowDataPacket & CardRow)[]>(`
      SELECT ${teacherFields} ${teacherFrom} WHERE p.id=? AND ${activeTeacher}
    `, [id]);
    if (rows[0]) return rows[0];
  }
  throw new QrError(409, 'El docente debe tener un perfil y una cuenta activos.');
}

async function list(conn: PoolConnection, req: NextApiRequest, res: NextApiResponse) {
  if (req.query.vista === 'carnets') {
    const q = z.string().trim().max(100).parse(req.query.q ?? '');
    const needle = '%' + q.replace(/[!%_]/g, '!$&') + '%';
    const group = cardGroups.parse(req.query.grupo ?? 'estudiante');
    const teacher = group === 'docente';
    const alias = teacher ? 'p' : 'e';
    const [rows] = await conn.execute<RowDataPacket[]>(`
      SELECT ${teacher ? teacherFields : studentFields}, EXISTS(
        SELECT 1 FROM tokens_qr t WHERE t.tipo_usuario=? AND t.id_ref=${alias}.id
          AND t.activo=1 AND (t.fecha_exp IS NULL OR t.fecha_exp>NOW())
      ) AS emitido ${teacher ? teacherFrom : studentFrom}
      WHERE ${teacher ? activeTeacher : enrolled} AND (${alias}.dni LIKE ? ESCAPE '!'
        OR CONCAT_WS(' ',${alias}.nombre,${alias}.apellido_paterno,${alias}.apellido_materno) LIKE ? ESCAPE '!'
        OR CONCAT_WS(' ',${alias}.apellido_paterno,${alias}.apellido_materno,${alias}.nombre) LIKE ? ESCAPE '!')
      ORDER BY nombre,${alias}.id LIMIT 50
    `, [group, needle, needle, needle]);
    res.json(teacher ? { teachers: rows } : { students: rows });
    return;
  }
  const [day] = await conn.query<RowDataPacket[]>("SELECT DATE_FORMAT(CURDATE(),'%Y-%m-%d') AS hoy");
  const date = z.string().date().parse(req.query.fecha ?? day[0].hoy);
  const [marks] = await conn.execute<RowDataPacket[]>(`
    SELECT ${markFields} ${markFrom} WHERE r.fecha=? AND r.tipo IN ('entrada','salida')
      AND r.id_token_qr IS NOT NULL
    UNION ALL
    SELECT ${teacherMarkFields} ${teacherMarkFrom} WHERE r.fecha=? AND r.id_token_qr IS NOT NULL
    ORDER BY hora DESC,id DESC,grupo LIMIT 200
  `, [date, date]);
  res.json({ marks, fecha: date });
}

async function mark(conn: PoolConnection, code: string, type: MarkType) {
  const hash = fingerprint(code);
  const [candidates] = await conn.execute<(RowDataPacket & { id_ref: number; tipo_usuario: CardGroup })[]>(
    'SELECT id_ref,tipo_usuario FROM tokens_qr WHERE token_hash=? AND activo=1 AND (fecha_exp IS NULL OR fecha_exp>NOW())', [hash]);
  const candidate = candidates[0];
  if (!candidate) throw new QrError(404, 'El carnet no está vigente, fue revocado o no existe.');
  // Lock the profile before the token, in the same order used by issuance and revocation.
  const { id_ref: id, tipo_usuario: group } = candidate;
  const student = group === 'estudiante' ? await availableStudent(conn, id) : null;
  if (!student) await availableTeacher(conn, id);
  const [tokens] = await conn.execute<RowDataPacket[]>(`
    SELECT id FROM tokens_qr WHERE token_hash=? AND id_ref=? AND tipo_usuario=?
      AND activo=1 AND (fecha_exp IS NULL OR fecha_exp>NOW()) FOR UPDATE
  `, [hash, id, group]);
  if (!tokens[0]) throw new QrError(404, 'El carnet no está vigente, fue revocado o no existe.');

  await conn.execute('CALL sp_registrar_asistencia_qr(?,?)', [hash, type]);
  // The procedure does not populate the section; save the current one in the same transaction.
  if (student) await conn.execute(`UPDATE registros_asistencia SET id_grado_seccion=?
    WHERE id_estudiante=? AND fecha=CURDATE() AND tipo=? AND id_token_qr=?`, [student.id_seccion, student.id, type, tokens[0].id]);
  const [rows] = await conn.execute<(RowDataPacket & AttendanceMark)[]>(`
    SELECT ${student ? markFields : teacherMarkFields} ${student ? markFrom : teacherMarkFrom}
    WHERE r.${student ? 'id_estudiante' : 'id_profesor'}=? AND r.fecha=CURDATE() AND r.tipo=? AND r.id_token_qr=?
  `, [id, type, tokens[0].id]);
  if (!rows[0]) throw new Error('Missing attendance mark');
  return rows[0];
}

async function write(conn: PoolConnection, req: NextApiRequest, res: NextApiResponse) {
  const input = qrAction.parse(req.body);
  await conn.query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
  await conn.beginTransaction();
  if (input.action === 'marcar') {
    const attendance = await mark(conn, input.codigo, input.tipo);
    await conn.commit();
    res.status(201).json({ attendance });
    return;
  }

  const group = input.docente !== undefined ? 'docente' : 'estudiante';
  const id = input.docente ?? input.estudiante;
  if (input.action === 'revocar') {
    if (!await lockProfile(conn, group, id)) throw new QrError(404, 'Perfil no encontrado.');
    await conn.execute('UPDATE tokens_qr SET activo=0 WHERE tipo_usuario=? AND id_ref=? AND activo=1', [group, id]);
    await conn.commit();
    res.json({ ok: true });
    return;
  }

  const { nombre, nivel, grado, seccion, anio, vence } = group === 'docente'
    ? await availableTeacher(conn, id) : await availableStudent(conn, id);
  const code = 'SERUNA1.' + randomBytes(32).toString('base64url');
  await conn.execute('UPDATE tokens_qr SET activo=0 WHERE tipo_usuario=? AND id_ref=? AND activo=1', [group, id]);
  await conn.execute<ResultSetHeader>(`INSERT INTO tokens_qr (tipo_usuario,id_ref,token_hash,fecha_exp)
    VALUES (?,?,?,DATE_ADD(?,INTERVAL 1 DAY))`, [group, id, fingerprint(code), vence]);
  const [schools] = await conn.query<RowDataPacket[]>('SELECT razon_social FROM configuracion_colegio WHERE id=1');
  await conn.commit();
  res.status(201).json({ id, nombre, nivel, grado, seccion, anio, vence, grupo: group, colegio: schools[0]?.razon_social ?? 'Excelencia Seruna', codigo: code });
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    res.status(405).json({ error: 'Método no permitido.' });
    return;
  }
  let conn: PoolConnection | undefined;
  let previous: string | undefined;
  try {
    conn = await getConnection();
    if (!await requireAdmin(conn, req, res)) return;
    const [zone] = await conn.query<RowDataPacket[]>('SELECT @@session.time_zone AS zone');
    previous = zone[0].zone;
    // The stored procedure uses CURDATE/NOW; keep all QR dates in Lima without changing the pool.
    await conn.query("SET SESSION time_zone='-05:00'");
    if (req.method === 'GET') await list(conn, req, res);
    else await write(conn, req, res);
  } catch (error) {
    await conn?.rollback().catch(() => undefined);
    if (error instanceof QrError) res.status(error.status).json({ error: error.message });
    else if (error instanceof ZodError) res.status(400).json({ error: error.issues[0]?.message ?? 'Datos inválidos.' });
    else if (error && typeof error === 'object' && 'code' in error &&
      (error.code === 'ER_DUP_ENTRY' || ('sqlState' in error && error.sqlState === '45000'))) {
      res.status(409).json({ error: 'Esta entrada o salida ya fue registrada hoy, o el carnet dejó de estar vigente.' });
    } else if (error && typeof error === 'object' && 'code' in error &&
      (error.code === 'ER_LOCK_DEADLOCK' || error.code === 'ER_LOCK_WAIT_TIMEOUT')) {
      res.status(409).json({ error: 'Hay otra operación en curso. Vuelva a intentar.' });
    } else {
      const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
      console.error('Error de asistencia QR:', code ?? (error instanceof Error ? error.name : 'operación fallida'));
      res.status(500).json({ error: 'No se pudo completar la operación de asistencia.' });
    }
  } finally {
    if (conn) {
      try {
        if (previous !== undefined) await conn.query('SET SESSION time_zone=?', [previous]);
        conn.release();
      } catch { conn.destroy(); }
    }
  }
}
