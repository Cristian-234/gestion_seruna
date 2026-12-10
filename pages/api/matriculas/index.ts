import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { ZodError } from 'zod';
import { getConnection } from '@/lib/db';
import { requireAdmin } from '@/lib/session';
import { departureSchema, enrollmentSchema, type EnrollmentData } from '@/lib/enrollment';

type Row<T> = RowDataPacket & T;

class EnrollmentError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function list(conn: PoolConnection, req: NextApiRequest) {
  const [years] = await conn.query<Row<EnrollmentData['years'][number]>[]>(`
    SELECT anio, activo, DATE_FORMAT(fecha_inicio_anio, '%Y-%m-%d') AS inicio
    FROM anio_escolar_config ORDER BY activo DESC, anio DESC
  `);
  const anio = req.query.anio === undefined ? years[0]?.anio ?? null : Number(req.query.anio);
  if (req.query.anio !== undefined && !years.some((year) => year.anio === anio)) {
    throw new EnrollmentError(400, 'Seleccione un año escolar configurado.');
  }
  const [students] = await conn.execute<Row<EnrollmentData['students'][number]>[]>(`
    SELECT e.id, CONCAT_WS(' ', e.apellido_paterno, e.apellido_materno, e.nombre) AS nombre, e.dni
    FROM v_estudiantes_activos e
    WHERE NOT EXISTS (SELECT 1 FROM matriculas m WHERE m.id_estudiante=e.id AND m.anio=?)
    ORDER BY nombre
  `, [anio]);
  const [sections] = await conn.execute<Row<EnrollmentData['sections'][number]>[]>(`
    SELECT g.id, g.nivel, g.grado, g.seccion, g.capacidad_max, COUNT(m.id) AS ocupadas
    FROM grados_secciones g LEFT JOIN matriculas m
      ON m.id_grado_seccion=g.id AND m.anio=? AND m.estado='activo'
    WHERE g.activo=1 AND g.nivel IN ('primaria','secundaria')
    GROUP BY g.id ORDER BY g.nivel, g.grado, g.seccion
  `, [anio]);
  const [enrollments] = await conn.execute<Row<EnrollmentData['enrollments'][number]>[]>(`
    SELECT m.id, CONCAT_WS(' ', e.apellido_paterno, e.apellido_materno, e.nombre) AS nombre, e.dni,
      g.nivel, g.grado, g.seccion, m.tipo_ingreso, m.estado,
      DATE_FORMAT(m.fecha_matricula, '%Y-%m-%d') AS fecha_matricula,
      DATE_FORMAT(m.fecha_retiro, '%Y-%m-%d') AS fecha_retiro, m.motivo_retiro,
      m.colegio_origen, m.codigo_modular_origen, m.bimestre_ingreso,
      m.mes_inicio_cobro, m.notas_bimestres_ant, m.observaciones
    FROM matriculas m JOIN estudiantes e ON e.id=m.id_estudiante
    JOIN grados_secciones g ON g.id=m.id_grado_seccion
    WHERE m.anio=? AND g.nivel IN ('primaria','secundaria') ORDER BY nombre, m.id
  `, [anio]);
  return { anio, years, students, sections, enrollments } satisfies EnrollmentData;
}

async function create(conn: PoolConnection, body: unknown) {
  const input = enrollmentSchema.parse(body);
  const [years] = await conn.execute<Row<{ activo: number; mes_inicio: number }>[]>(`
    SELECT activo, MONTH(fecha_inicio_anio) AS mes_inicio
    FROM anio_escolar_config WHERE anio=? LOCK IN SHARE MODE
  `, [input.anio]);
  if (!years[0]?.activo) throw new EnrollmentError(409, 'Solo se puede matricular en el año activo.');

  const [students] = await conn.execute<RowDataPacket[]>(`
    SELECT e.id FROM estudiantes e JOIN usuarios u ON u.id=e.id_usuario
    WHERE e.id=? AND e.deleted_at IS NULL AND u.activo=1 AND u.deleted_at IS NULL AND u.rol='estudiante'
    FOR UPDATE
  `, [input.id_estudiante]);
  if (!students.length) throw new EnrollmentError(409, 'El estudiante no tiene un perfil activo.');
  const [existing] = await conn.execute<RowDataPacket[]>(
    'SELECT id FROM matriculas WHERE id_estudiante=? AND anio=? FOR UPDATE', [input.id_estudiante, input.anio],
  );
  if (existing.length) throw new EnrollmentError(409, 'El estudiante ya tiene una matrícula para este año.');

  // The section lock serializes admissions competing for the last seat.
  const [sections] = await conn.execute<Row<{ capacidad_max: number }>[]>(`
    SELECT capacidad_max FROM grados_secciones
    WHERE id=? AND activo=1 AND nivel IN ('primaria','secundaria') FOR UPDATE
  `, [input.id_grado_seccion]);
  if (!sections.length) throw new EnrollmentError(409, 'La sección no está disponible.');
  const [occupied] = await conn.execute<RowDataPacket[]>(
    "SELECT id FROM matriculas WHERE id_grado_seccion=? AND anio=? AND estado='activo' FOR UPDATE",
    [input.id_grado_seccion, input.anio],
  );
  if (occupied.length >= sections[0].capacidad_max) throw new EnrollmentError(409, 'La sección no tiene vacantes.');

  const transfer = input.tipo_ingreso === 'traslado_entrada';
  const month = transfer ? input.mes_inicio_cobro : years[0].mes_inicio;
  if (!month || month < years[0].mes_inicio) throw new EnrollmentError(400, 'El cobro no puede comenzar antes del inicio del año lectivo.');
  const [result] = await conn.execute<ResultSetHeader>(`
    INSERT INTO matriculas (id_estudiante, id_grado_seccion, anio, tipo_ingreso, fecha_matricula,
      colegio_origen, codigo_modular_origen, bimestre_ingreso, mes_inicio_cobro, notas_bimestres_ant,
      cuota_ingreso_aplicada, observaciones)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `, [input.id_estudiante, input.id_grado_seccion, input.anio, input.tipo_ingreso,
    input.fecha_matricula, transfer ? input.colegio_origen ?? null : null,
    transfer ? input.codigo_modular_origen || null : null, transfer ? input.bimestre_ingreso ?? null : null,
    month, transfer && input.notas_bimestres_ant ? JSON.stringify({ resumen: input.notas_bimestres_ant }) : null,
    input.tipo_ingreso === 'nuevo' && input.cuota_ingreso_aplicada ? 1 : 0, input.observaciones || null]);
  await conn.execute('CALL sp_generar_cuotas_matricula(?, ?)', [result.insertId, input.anio]);
  return result.insertId;
}

async function depart(conn: PoolConnection, body: unknown) {
  const input = departureSchema.parse(body);
  const [rows] = await conn.execute<Row<{ estado: string; anio: number; fecha_matricula: string }>[]>(`
    SELECT m.estado, m.anio, DATE_FORMAT(m.fecha_matricula, '%Y-%m-%d') AS fecha_matricula
    FROM matriculas m WHERE m.id=? AND EXISTS (
      SELECT 1 FROM grados_secciones g WHERE g.id=m.id_grado_seccion AND g.nivel IN ('primaria','secundaria')
    ) FOR UPDATE
  `, [input.id]);
  const row = rows[0];
  if (!row) throw new EnrollmentError(404, 'Matrícula no encontrada.');
  if (row.estado !== 'activo') throw new EnrollmentError(409, 'La matrícula ya no está activa.');
  if (input.fecha_retiro < row.fecha_matricula || Number(input.fecha_retiro.slice(0, 4)) !== row.anio) {
    throw new EnrollmentError(400, 'La salida debe ser del mismo año y no anterior a la matrícula.');
  }
  await conn.execute('UPDATE matriculas SET estado=?, fecha_retiro=?, motivo_retiro=? WHERE id=?',
    [input.estado, input.fecha_retiro, input.motivo_retiro, input.id]);
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'no-store');
  if (!['GET', 'POST', 'PATCH'].includes(req.method ?? '')) {
    res.setHeader('Allow', 'GET, POST, PATCH');
    return res.status(405).json({ error: 'Método no permitido.' });
  }

  let conn: PoolConnection | undefined;
  try {
    conn = await getConnection();
    if (!await requireAdmin(conn, req, res)) return;
    if (req.method === 'GET') return res.json(await list(conn, req));

    await conn.query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
    await conn.beginTransaction();
    const id = req.method === 'POST' ? await create(conn, req.body) : await depart(conn, req.body);
    await conn.commit();
    return id ? res.status(201).json({ id }) : res.status(200).json({ ok: true });
  } catch (error) {
    await conn?.rollback().catch(() => undefined);
    if (error instanceof EnrollmentError) return res.status(error.status).json({ error: error.message });
    if (error instanceof ZodError) {
      return res.status(400).json({ error: error.issues[0]?.message ?? 'Datos inválidos.' });
    }
    if (typeof error === 'object' && error && 'code' in error) {
      if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'El estudiante ya tiene una matrícula para este año.' });
      if (error.code === 'ER_SP_DOES_NOT_EXIST') {
        return res.status(503).json({ error: 'No se generaron las cuotas porque falta el procedimiento en la base de datos. La matrícula no se guardó.' });
      }
      if (error.code === 'ER_LOCK_DEADLOCK' || error.code === 'ER_LOCK_WAIT_TIMEOUT') {
        return res.status(409).json({ error: 'Otra operación está en curso. Intente nuevamente.' });
      }
    }
    console.error('Error en matrículas:', error);
    return res.status(500).json({ error: 'No se pudo completar la operación de matrícula.' });
  } finally {
    conn?.release();
  }
}
