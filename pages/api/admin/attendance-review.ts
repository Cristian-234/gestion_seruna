import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';
import { getConnection } from '@/lib/db';
import { requireAdmin } from '@/lib/session';
import { attendanceClock } from '@/lib/attendance-journal';
import { cardGroups, type CardGroup, type MarkType } from '@/lib/asistencia-qr';
import {
  attendanceTarget, attendanceWrite, canCloseDay, canJustify, entryState, findDailyMark, idSchema,
  type AttendanceOptions, type AttendanceState, type DailyMark, type DailyPerson, type ReviewWrite,
} from '@/lib/attendance-review';

const idQuery = z.string().regex(/^\d{1,10}$/).transform(Number).pipe(idSchema);
const query = z.discriminatedUnion('vista', [
  z.object({ vista: z.literal('opciones') }).strict(),
  z.object({ vista: z.literal('jornadas'), grupo: cardGroups, destino: idQuery,
    anio: z.string().regex(/^\d{4}$/).transform(Number) }).strict(),
  z.object({ vista: z.literal('revision'), grupo: cardGroups, destino: idQuery.optional(), fecha: z.string().date() }).strict(),
]);

class ReviewError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

async function options(conn: PoolConnection, now: string) {
  const [anios] = await conn.query<(RowDataPacket & AttendanceOptions['anios'][number])[]>(
    'SELECT anio,activo FROM anio_escolar_config ORDER BY activo DESC,anio DESC');
  const [secciones] = await conn.query<(RowDataPacket & AttendanceOptions['secciones'][number])[]>(`
    SELECT id,CONCAT(IF(nivel='primaria','Primaria','Secundaria'),' · ',grado,'° ',seccion) AS nombre
    FROM grados_secciones WHERE nivel IN ('primaria','secundaria') ORDER BY nivel,grado,seccion
  `);
  const [docentes] = await conn.query<(RowDataPacket & AttendanceOptions['docentes'][number])[]>(`
    SELECT p.id,CONCAT_WS(' ',p.apellido_paterno,p.apellido_materno,p.nombre) AS nombre
    FROM profesores p WHERE p.deleted_at IS NULL AND p.activo=1 ORDER BY nombre,p.id
  `);
  return { hoy: now.slice(0, 10), anios, secciones, docentes } satisfies AttendanceOptions;
}

type RosterRow = RowDataPacket & {
  id: number; nombre: string; seccion: number | null; inicio: string | null; fin: string | null; tolerancia: number;
  entradaId: number | null; entradaHora: string | null; entradaEstado: AttendanceState; entradaQr: number | null; entradaVersion: string;
  salidaId: number | null; salidaHora: string | null; salidaEstado: AttendanceState; salidaQr: number | null; salidaVersion: string;
};

async function daily(conn: PoolConnection, scope: { grupo: CardGroup; destino?: number; fecha: string }, now: string) {
  const { grupo, destino, fecha } = scope;
  if (fecha > now.slice(0, 10)) throw new ReviewError(400, 'No se puede revisar una fecha futura.');
  const student = grupo === 'estudiante';
  if (student !== (destino !== undefined)) throw new ReviewError(400, 'Seleccione una sección para los estudiantes.');
  const t = attendanceTarget(grupo);
  const source = student ? `
    matriculas m JOIN estudiantes p ON p.id=m.id_estudiante AND p.deleted_at IS NULL
    JOIN anio_escolar_config y ON y.anio=m.anio
    JOIN grados_secciones g ON g.id=m.id_grado_seccion AND g.nivel IN ('primaria','secundaria')
  ` : 'profesores p';
  const markFields = (alias: 'entrada' | 'salida') => `
    ${alias}.id AS ${alias}Id, DATE_FORMAT(${alias}.hora_marcacion,'%H:%i:%s') AS ${alias}Hora,
    ${alias}.estado AS ${alias}Estado,${alias}.id_token_qr AS ${alias}Qr,
    CONCAT(${alias}.id,':',COALESCE((
      SELECT MAX(b.id) FROM asistencia_revision_bitacora b
      WHERE b.grupo='${grupo}' AND b.id_persona=p.id AND b.fecha=d.fecha AND b.tipo='${alias}'
    ),0)) AS ${alias}Version`;
  const [rows] = await conn.execute<RosterRow[]>(`
    WITH dia AS (SELECT CAST(? AS DATE) AS fecha)
    SELECT p.id,CONCAT_WS(' ',p.apellido_paterno,p.apellido_materno,p.nombre) AS nombre,
      ${student ? 'g.id' : 'NULL'} AS seccion, TIME_FORMAT(j.hora_inicio,'%H:%i') AS inicio,
      TIME_FORMAT(j.hora_fin,'%H:%i') AS fin,j.tolerancia_min AS tolerancia,
      ${markFields('entrada')},${markFields('salida')}
    FROM ${source} CROSS JOIN dia d
    LEFT JOIN asistencia_jornadas j ON j.${t.target}=${student ? 'g.id' : 'p.id'}
      AND j.anio=YEAR(d.fecha) AND j.dia=WEEKDAY(d.fecha)+1
    LEFT JOIN ${t.table} entrada ON entrada.${t.person}=p.id AND entrada.fecha=d.fecha AND entrada.tipo='entrada'
    LEFT JOIN ${t.table} salida ON salida.${t.person}=p.id AND salida.fecha=d.fecha AND salida.tipo='salida'
    WHERE ${student ? `g.id=? AND m.anio=YEAR(d.fecha) AND m.fecha_matricula<=d.fecha
      AND (m.fecha_retiro IS NULL OR m.fecha_retiro>d.fecha)
      AND (m.estado IN ('activo','promovido','egresado') OR m.fecha_retiro>d.fecha)
      AND d.fecha BETWEEN y.fecha_inicio_anio AND y.fecha_fin_anio` :
    "p.deleted_at IS NULL AND (p.fecha_ingreso IS NULL OR p.fecha_ingreso<=d.fecha) AND (p.activo=1 OR entrada.id IS NOT NULL OR salida.id IS NOT NULL)"}
    ORDER BY p.apellido_paterno,p.apellido_materno,p.nombre,p.id
  `, student ? [fecha, destino] : [fecha]);
  return rows.map((row): DailyPerson => {
    const mark = (tipo: MarkType): DailyMark | null => {
      const id = row[`${tipo}Id`];
      return id === null ? null : { id, hora: row[`${tipo}Hora`], estado: row[`${tipo}Estado`],
        origen: row[`${tipo}Qr`] ? 'qr' : 'manual', version: row[`${tipo}Version`] };
    };
    const jornada = row.inicio && row.fin ? { inicio: row.inicio, fin: row.fin, tolerancia: row.tolerancia } : null;
    return { id: row.id, nombre: row.nombre, seccion: row.seccion, entrada: mark('entrada'), salida: mark('salida'),
      jornada, puedeCerrar: !!jornada && canCloseDay(fecha, jornada.fin, now) };
  });
}

async function saveReview(conn: PoolConnection, input: ReviewWrite, adminId: number, now: string) {
  const t = attendanceTarget(input.grupo);
  const batch = input.accion === 'justificacion_lote' ? new Map(input.personas.map(p => [p.id, p.version])) : null;
  const ids = input.accion === 'ausencia' ? input.personas :
    input.accion === 'justificacion_lote' ? input.personas.map(p => p.id) : [input.persona];
  const placeholders = ids.map(() => '?').join(',');
  // QR and DNI take the same profile lock before writing a mark.
  await conn.execute(`SELECT id FROM ${t.profile} WHERE id IN (${placeholders}) ORDER BY id FOR UPDATE`, ids);
  const roster = new Map((await daily(conn, input, now)).map(person => [person.id, person]));
  for (const id of ids) {
    const person = roster.get(id);
    if (!person) throw new ReviewError(409, 'Una persona ya no pertenece a esta revisión. Actualice la vista.');
    const tipo = input.accion === 'correccion' ? input.tipo : 'entrada';
    const previous = findDailyMark(person, tipo);
    if (input.accion === 'ausencia' && (!person.puedeCerrar || person.entrada || person.salida)) {
      throw new ReviewError(409, 'Solo puede confirmar faltas de jornadas cerradas sin entrada ni salida. Actualice la vista.');
    }
    if (input.accion !== 'ausencia' && (previous?.version ?? null) !==
        (input.accion === 'justificacion_lote' ? batch?.get(id) : input.version)) {
      throw new ReviewError(409, 'La marcación cambió. Actualice la vista antes de continuar.');
    }
    if ((input.accion === 'justificacion' || input.accion === 'justificacion_lote') &&
        (!canJustify(person) || (input.accion === 'justificacion_lote' && previous?.estado === 'presente'))) {
      throw new ReviewError(409, 'Solo se puede justificar una marcación existente o una jornada cerrada.');
    }

    let state: AttendanceState = input.accion === 'ausencia' ? 'ausente' : 'justificado';
    let time = previous?.hora ?? null;
    if (input.accion === 'correccion') {
      time = input.hora + ':00';
      if (`${input.fecha} ${time}` > now) throw new ReviewError(400, 'No se puede registrar una hora futura.');
      if ((tipo === 'entrada' && person.salida?.hora && time > person.salida.hora) ||
          (tipo === 'salida' && person.entrada?.hora && time < person.entrada.hora)) {
        throw new ReviewError(400, 'La salida no puede ser anterior a la entrada.');
      }
      state = previous?.estado === 'justificado' ? 'justificado' :
        tipo === 'entrada' ? entryState(time, person.jornada) : 'presente';
    }
    const stamped = time ? `${input.fecha} ${time}` : null;
    if (previous) {
      await conn.execute(`
        UPDATE ${t.table} SET hora_marcacion=?,estado=?,id_registro_manual=?,observacion=? WHERE id=?
      `, [stamped, state, adminId, input.motivo, previous.id]);
    } else {
      const student = input.grupo === 'estudiante';
      await conn.execute(`
        INSERT INTO ${t.table} (${t.person},${student ? 'id_grado_seccion,' : ''}fecha,tipo,hora_marcacion,estado,id_registro_manual,observacion)
        VALUES (${student ? '?,' : ''}?,?,?,?,?,?,?)
      `, [id, ...(student ? [person.seccion] : []), input.fecha, tipo, stamped, state, adminId, input.motivo]);
    }
    await conn.execute(`
      INSERT INTO asistencia_revision_bitacora (grupo,id_persona,fecha,tipo,accion,id_usuario,motivo,anterior,resultado)
      VALUES (?,?,?,?,?,?,?,?,?)
    `, [input.grupo, id, input.fecha, tipo, input.accion === 'justificacion_lote' ? 'justificacion' : input.accion, adminId, input.motivo,
      previous ? JSON.stringify(previous) : null, JSON.stringify({ hora: time, estado: state })]);
  }
  return ids.length;
}

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  res.setHeader('Cache-Control', 'private, no-store');
  if (req.method !== 'GET' && req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Método no permitido.' });
  }
  let conn: PoolConnection | undefined;
  try {
    conn = await getConnection();
    const admin = await requireAdmin(conn, req, res);
    if (!admin) return;
    const now = await attendanceClock(conn);
    if (req.method === 'GET') {
      const input = query.parse(req.query);
      if (input.vista === 'opciones') return res.json(await options(conn, now));
      if (input.vista === 'revision') return res.json({ personas: await daily(conn, input, now) });
      const [dias] = await conn.execute<RowDataPacket[]>(`
        SELECT dia,TIME_FORMAT(hora_inicio,'%H:%i') AS inicio,TIME_FORMAT(hora_fin,'%H:%i') AS fin,
          tolerancia_min AS tolerancia
        FROM asistencia_jornadas WHERE ${attendanceTarget(input.grupo).target}=? AND anio=? ORDER BY dia
      `, [input.destino, input.anio]);
      return res.json({ dias });
    }

    const input = attendanceWrite.parse(req.body);
    if (input.accion === 'programar' || input.accion === 'quitar_jornada') {
      const target = attendanceTarget(input.grupo).target;
      if (input.accion === 'quitar_jornada') {
        await conn.execute(`DELETE FROM asistencia_jornadas WHERE ${target}=? AND anio=? AND dia=?`,
          [input.destino, input.anio, input.dia]);
      } else {
        const valid = await options(conn, now);
        if (!(input.grupo === 'estudiante' ? valid.secciones : valid.docentes).some(p => p.id === input.destino) ||
            !valid.anios.some(y => y.anio === input.anio)) throw new ReviewError(400, 'Seleccione un año y un destino válidos.');
        const params = input.dias.flatMap(dia => [input.anio, input.destino, dia, input.inicio, input.fin, input.tolerancia]);
        await conn.execute(`
          INSERT INTO asistencia_jornadas (anio,${target},dia,hora_inicio,hora_fin,tolerancia_min)
          VALUES ${input.dias.map(() => '(?,?,?,?,?,?)').join(',')}
          ON DUPLICATE KEY UPDATE hora_inicio=VALUES(hora_inicio),hora_fin=VALUES(hora_fin),tolerancia_min=VALUES(tolerancia_min)
        `, params);
      }
      return res.json({ ok: true });
    }

    await conn.query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
    await conn.beginTransaction();
    const total = await saveReview(conn, input, admin.id, now);
    await conn.commit();
    res.json({ total });
  } catch (error) {
    await conn?.rollback().catch(() => undefined);
    if (error instanceof z.ZodError) return res.status(400).json({ error: error.issues[0]?.message ?? 'Datos inválidos.' });
    if (error instanceof ReviewError) return res.status(error.status).json({ error: error.message });
    const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
    if (code === 'ER_NO_SUCH_TABLE' || code === 'ER_BAD_NULL_ERROR') {
      return res.status(503).json({ error: 'Aplica la migración 004 de asistencia antes de usar esta sección.' });
    }
    if (code === 'ER_DUP_ENTRY' || code === 'ER_LOCK_DEADLOCK' || code === 'ER_LOCK_WAIT_TIMEOUT') {
      return res.status(409).json({ error: 'La asistencia cambió durante la operación. Actualice la vista.' });
    }
    console.error('Error en revisión de asistencia:', code ?? 'operación fallida');
    res.status(500).json({ error: 'No se pudo completar la operación de asistencia.' });
  } finally { conn?.release(); }
}
