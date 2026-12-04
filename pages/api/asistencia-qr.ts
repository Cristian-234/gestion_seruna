import { createHash, randomBytes } from 'node:crypto';
import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { ZodError, z } from 'zod';
import { getConnection } from '@/lib/db';
import { requireAdmin } from '@/lib/session';
import { qrAction, type AttendanceMark, type MarkType, type StudentCardRow } from '@/lib/asistencia-qr';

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
const markFields = `r.id,CONCAT_WS(' ',e.apellido_paterno,e.apellido_materno,e.nombre) AS nombre,s.nivel,s.grado,s.seccion,
  DATE_FORMAT(r.hora_marcacion,'%H:%i:%s') AS hora,DATE_FORMAT(r.fecha,'%Y-%m-%d') AS fecha,r.tipo`;
const markFrom = `FROM registros_asistencia r JOIN estudiantes e ON e.id=r.id_estudiante
  LEFT JOIN grados_secciones s ON s.id=r.id_grado_seccion`;

async function availableStudent(conn: PoolConnection, id: number) {
  const [rows] = await conn.execute<(RowDataPacket & StudentCardRow & { id_seccion: number })[]>(`
    SELECT ${studentFields} ${studentFrom} WHERE e.id=? AND ${enrolled}
    ORDER BY y.anio DESC LIMIT 2 FOR UPDATE OF e,m
  `, [id]);
  if (rows.length !== 1) throw new QrError(409, 'El estudiante no tiene una matrícula activa única y vigente.');
  return rows[0];
}

async function list(conn: PoolConnection, req: NextApiRequest, res: NextApiResponse) {
  if (req.query.vista === 'carnets') {
    const q = z.string().trim().max(100).parse(req.query.q ?? '');
    const needle = '%' + q.replace(/[!%_]/g, '!$&') + '%';
    const [students] = await conn.execute<RowDataPacket[]>(`
      SELECT ${studentFields}, EXISTS(
        SELECT 1 FROM tokens_qr t WHERE t.tipo_usuario='estudiante' AND t.id_ref=e.id
          AND t.activo=1 AND (t.fecha_exp IS NULL OR t.fecha_exp>NOW())
      ) AS emitido ${studentFrom}
      WHERE ${enrolled} AND (e.dni LIKE ? ESCAPE '!'
        OR CONCAT_WS(' ',e.nombre,e.apellido_paterno,e.apellido_materno) LIKE ? ESCAPE '!'
        OR CONCAT_WS(' ',e.apellido_paterno,e.apellido_materno,e.nombre) LIKE ? ESCAPE '!')
      ORDER BY nombre,e.id LIMIT 50
    `, [needle, needle, needle]);
    res.json({ students });
    return;
  }
  const [day] = await conn.query<RowDataPacket[]>("SELECT DATE_FORMAT(CURDATE(),'%Y-%m-%d') AS hoy");
  const date = z.string().date().parse(req.query.fecha ?? day[0].hoy);
  const [marks] = await conn.execute<RowDataPacket[]>(`
    SELECT ${markFields} ${markFrom} WHERE r.fecha=? AND r.tipo IN ('entrada','salida')
      AND r.id_token_qr IS NOT NULL ORDER BY r.hora_marcacion DESC,r.id DESC LIMIT 200
  `, [date]);
  res.json({ marks, fecha: date });
}

async function mark(conn: PoolConnection, code: string, type: MarkType) {
  const hash = fingerprint(code);
  const [candidates] = await conn.execute<RowDataPacket[]>(
    "SELECT id_ref FROM tokens_qr WHERE token_hash=? AND tipo_usuario='estudiante' AND activo=1 AND (fecha_exp IS NULL OR fecha_exp>NOW())", [hash]);
  if (!candidates[0]) throw new QrError(404, 'El carnet no está vigente, fue revocado o no existe.');
  // Lock the student before the token, in the same order used by issuance and revocation.
  const student = await availableStudent(conn, candidates[0].id_ref);
  const [tokens] = await conn.execute<RowDataPacket[]>(`
    SELECT id FROM tokens_qr WHERE token_hash=? AND id_ref=? AND tipo_usuario='estudiante'
      AND activo=1 AND (fecha_exp IS NULL OR fecha_exp>NOW()) FOR UPDATE
  `, [hash, student.id]);
  if (!tokens[0]) throw new QrError(404, 'El carnet no está vigente, fue revocado o no existe.');

  await conn.execute('CALL sp_registrar_asistencia_qr(?,?)', [hash, type]);
  // The procedure does not populate the section; save the current one in the same transaction.
  await conn.execute(`UPDATE registros_asistencia SET id_grado_seccion=?
    WHERE id_estudiante=? AND fecha=CURDATE() AND tipo=? AND id_token_qr=?`, [student.id_seccion, student.id, type, tokens[0].id]);
  const [rows] = await conn.execute<(RowDataPacket & AttendanceMark)[]>(`
    SELECT ${markFields} ${markFrom}
    WHERE r.id_estudiante=? AND r.fecha=CURDATE() AND r.tipo=? AND r.id_token_qr=?
  `, [student.id, type, tokens[0].id]);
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

  if (input.action === 'revocar') {
    const [rows] = await conn.execute<RowDataPacket[]>('SELECT id FROM estudiantes WHERE id=? FOR UPDATE', [input.estudiante]);
    if (!rows[0]) throw new QrError(404, 'Estudiante no encontrado.');
    await conn.execute("UPDATE tokens_qr SET activo=0 WHERE tipo_usuario='estudiante' AND id_ref=? AND activo=1", [input.estudiante]);
    await conn.commit();
    res.json({ ok: true });
    return;
  }

  const { id, nombre, nivel, grado, seccion, anio, vence } = await availableStudent(conn, input.estudiante);
  const code = 'SERUNA1.' + randomBytes(32).toString('base64url');
  await conn.execute("UPDATE tokens_qr SET activo=0 WHERE tipo_usuario='estudiante' AND id_ref=? AND activo=1", [id]);
  await conn.execute<ResultSetHeader>(`INSERT INTO tokens_qr (tipo_usuario,id_ref,token_hash,fecha_exp)
    VALUES ('estudiante',?,?,DATE_ADD(?,INTERVAL 1 DAY))`, [id, fingerprint(code), vence]);
  const [schools] = await conn.query<RowDataPacket[]>('SELECT razon_social FROM configuracion_colegio WHERE id=1');
  await conn.commit();
  res.status(201).json({ id, nombre, nivel, grado, seccion, anio, vence, colegio: schools[0]?.razon_social ?? 'Excelencia Seruna', codigo: code });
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
      console.error('Error de asistencia QR:', error instanceof Error ? error.name : 'operación fallida');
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
