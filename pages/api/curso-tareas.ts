import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { z, ZodError } from 'zod';
import { getConnection } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { parseStudentCourseId, studentCourseDetail } from '@/lib/student-course-detail';
import { maxTaskFileSize } from '@/lib/course-work';
import { configuredTaskStorage, TaskAttachmentNotFound, type TaskAttachmentStorage } from '@/lib/task-attachment-storage';
import { activeEnrollment, assignedCourses, currentEnrollment } from '@/lib/student-overview';
import { deliveryNoticeHref, taskNoticeHref, taskPublishedTitle, taskReviewedTitle, taskSubmittedTitle } from '@/lib/student-task-notices';

export const config = { api: { bodyParser: { sizeLimit: '6mb' } } };
const limaNow = '(UTC_TIMESTAMP() - INTERVAL 5 HOUR)';
const dateFormat = "'%Y-%m-%dT%H:%i:%s-05:00'";
const id = z.string().transform(parseStudentCourseId).pipe(z.number().int().positive());
const points = z.union([z.string(), z.number()]).transform((value) => String(value).trim())
  .pipe(z.string().regex(/^\d{1,3}(?:[.,]\d{1,2})?$/, 'Ingrese un puntaje válido con hasta dos decimales.'))
  .transform((value) => Number(value.replace(',', '.')));
const deadlineInput = z.string().regex(/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/, 'Seleccione una fecha y hora válidas.')
  .refine((value) => z.string().date().safeParse(value.slice(0, 10)).success, 'Seleccione una fecha válida.');
const maxPointsInput = points.refine((value) => value > 0, 'El puntaje máximo debe ser mayor que cero.');
const taskDetails = z.object({
  titulo: z.string().trim().min(1, 'Ingrese un título.').max(200),
  descripcion: z.string().trim().max(6000).default(''),
});
const taskSchema = taskDetails.extend({ fecha_entrega: deadlineInput, max_puntos: maxPointsInput.default('100') });
const taskChangeSchema = z.discriminatedUnion('accion', [
  taskDetails.extend({ accion: z.literal('editar'), fecha_entrega: deadlineInput.optional(), max_puntos: maxPointsInput.optional() }),
  z.object({ accion: z.literal('desactivar') }),
  z.object({ accion: z.literal('reactivar') }),
]);
const gradingSchema = z.object({
  puntos_obtenidos: points,
  retroaliment: z.string().trim().max(6000, 'La retroalimentación no puede superar los 6000 caracteres.').default(''),
});
const submissionSchema = z.object({
  comentario: z.string().trim().max(3000).default(''),
  archivo: z.string().min(4).max(Math.ceil(maxTaskFileSize / 3) * 4).regex(/^[A-Za-z0-9+/]+={0,2}$/).optional(),
}).refine(({ comentario, archivo }) => !!comentario || !!archivo, 'Escribe una respuesta o adjunta un archivo.');

class WorkError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}
const unavailable = () => new WorkError(404, 'Curso o tarea no disponible.');
const duplicate = () => new WorkError(409, 'Esta tarea ya tiene una entrega registrada.');

async function teacherCourse(conn: PoolConnection, course: number, teacher: number) {
  const [rows] = await conn.execute<RowDataPacket[]>(`
    SELECT c.nombre,c.anio,s.nivel,s.grado,s.seccion
    FROM cursos c JOIN grados_secciones s ON s.id=c.id_grado_seccion AND s.activo=1
    JOIN areas_curriculares a ON a.id=c.id_area AND a.activo=1
    JOIN anio_escolar_config y ON y.anio=c.anio AND y.activo=1
    WHERE c.id=? AND c.id_profesor=? AND c.activo=1 AND s.nivel IN ('primaria','secundaria')
  `, [course, teacher]);
  if (!rows[0]) throw unavailable();
  return rows[0];
}

async function taskInCourse(conn: PoolConnection, course: number, task: number, active = false) {
  const [rows] = await conn.execute<RowDataPacket[]>(
    'SELECT id FROM tareas WHERE id=? AND id_curso=?' + (active ? ' AND activo=1' : ''), [task, course]);
  if (!rows.length) throw unavailable();
}

const submittedFrom = `FROM entregas e JOIN tareas t ON t.id=e.id_tarea
  JOIN cursos c ON c.id=t.id_curso JOIN matriculas m
    ON m.id_estudiante=e.id_estudiante AND m.anio=c.anio AND m.id_grado_seccion=c.id_grado_seccion
  JOIN estudiantes s ON s.id=e.id_estudiante AND s.deleted_at IS NULL`;

async function sendAttachment(res: NextApiResponse, url: string, storage: TaskAttachmentStorage) {
  const file = await storage.download(url);
  if (typeof file === 'string') return res.redirect(302, file);
  res.setHeader('Content-Type', file.contentType);
  res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`);
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.status(200).send(file.bytes);
}

async function teacherRead(conn: PoolConnection, req: NextApiRequest, res: NextApiResponse, course: number, teacher: number, storage: TaskAttachmentStorage) {
  const curso = await teacherCourse(conn, course, teacher);
  if (req.query.tarea === undefined) {
    const [tareas] = await conn.execute<RowDataPacket[]>(`
      SELECT a.id,a.titulo,a.descripcion,a.max_puntos,a.activo,DATE_FORMAT(a.fecha_entrega,${dateFormat}) AS fecha_entrega,
        EXISTS(SELECT 1 FROM entregas e WHERE e.id_tarea=a.id AND e.estado<>'pendiente') AS con_entregas,
        (SELECT COUNT(*) ${submittedFrom}
         WHERE e.id_tarea=a.id AND c.id_profesor=? AND e.estado<>'pendiente') AS entregadas
      FROM tareas a WHERE a.id_curso=? ORDER BY a.activo DESC,a.fecha_entrega DESC,a.id DESC
    `, [teacher, course]);
    return res.json({ curso, tareas });
  }
  const task = id.parse(req.query.tarea);
  await taskInCourse(conn, course, task);
  if (req.query.archivo === '1') {
    const delivery = id.parse(req.query.entrega);
    const [rows] = await conn.execute<RowDataPacket[]>(`
      SELECT e.archivo_url ${submittedFrom}
      WHERE e.id=? AND t.id=? AND c.id=? AND c.id_profesor=? AND e.estado<>'pendiente' AND e.archivo_url IS NOT NULL
    `, [delivery, task, course, teacher]);
    if (!rows[0]) throw unavailable();
    return sendAttachment(res, rows[0].archivo_url, storage);
  }
  const delivery = req.query.entrega === undefined ? null : id.parse(req.query.entrega);
  const [entregas] = await conn.execute<RowDataPacket[]>(`
    SELECT e.id,CONCAT_WS(' ',s.apellido_paterno,s.apellido_materno,s.nombre) AS estudiante,
      e.comentario,DATE_FORMAT(e.fecha_entrega,${dateFormat}) AS fecha,e.estado,(e.archivo_url IS NOT NULL) AS tiene_archivo,
      e.puntos_obtenidos,e.retroaliment,COALESCE(e.fecha_entrega>t.fecha_entrega,0) AS fue_tardia
    ${submittedFrom} WHERE t.id=? AND c.id=? AND c.id_profesor=? AND e.estado<>'pendiente'
      AND (? IS NULL OR e.id=?)
    ORDER BY s.apellido_paterno,s.apellido_materno,s.nombre,e.id
  `, [task, course, teacher, delivery, delivery]);
  if (delivery !== null && !entregas.length) throw unavailable();
  return res.json({ entregas });
}

async function lockCourse(conn: PoolConnection, course: number) {
  const [rows] = await conn.execute<RowDataPacket[]>('SELECT anio FROM cursos WHERE id=? FOR UPDATE', [course]);
  if (!rows[0]) throw unavailable();
  return rows[0].anio as number;
}

async function publish(conn: PoolConnection, req: NextApiRequest, res: NextApiResponse, course: number, teacher: number) {
  const input = taskSchema.parse(req.body);
  await conn.beginTransaction();
  await lockCourse(conn, course);
  await teacherCourse(conn, course, teacher);
  const date = await futureDeadline(conn, input.fecha_entrega);
  const [result] = await conn.execute<ResultSetHeader>(
    'INSERT INTO tareas (id_curso,titulo,descripcion,fecha_entrega,max_puntos) VALUES (?,?,?,?,?)',
    [course, input.titulo, input.descripcion || null, date, input.max_puntos]);
  await conn.execute(`
    INSERT INTO notificaciones (id_usuario,tipo,titulo,mensaje,url_accion)
    SELECT DISTINCT u.id,'recordatorio',?,?,? ${currentEnrollment} ${assignedCourses}
    JOIN estudiantes e ON e.id=m.id_estudiante AND e.deleted_at IS NULL
    JOIN usuarios u ON u.id=e.id_usuario AND u.rol='estudiante' AND u.activo=1 AND u.deleted_at IS NULL
    WHERE c.id=? AND ${activeEnrollment}
  `, [taskPublishedTitle, taskPublishedTitle, taskNoticeHref(course, result.insertId), course]);
  await conn.commit();
  return res.status(201).json({ id: result.insertId });
}

async function futureDeadline(conn: PoolConnection, value: string) {
  const date = value.replace('T', ' ') + ':00';
  const [[valid]] = await conn.execute<RowDataPacket[]>(`SELECT CAST(? AS DATETIME)>${limaNow} AS futuro`, [date]);
  if (!Number(valid.futuro)) throw new WorkError(400, 'La fecha de entrega debe ser posterior a la hora actual de Lima.');
  return date;
}

async function changeTask(conn: PoolConnection, req: NextApiRequest, res: NextApiResponse, course: number, teacher: number) {
  const task = id.parse(req.query.tarea);
  const input = taskChangeSchema.parse(req.body);
  // Submissions and grading acquire the same course lock before changing task state.
  await conn.beginTransaction();
  await lockCourse(conn, course);
  await teacherCourse(conn, course, teacher);
  const [[target]] = await conn.execute<RowDataPacket[]>(`
    SELECT max_puntos,DATE_FORMAT(fecha_entrega,'%Y-%m-%dT%H:%i') AS plazo
    FROM tareas WHERE id=? AND id_curso=? FOR UPDATE
  `, [task, course]);
  if (!target) throw unavailable();

  if (input.accion === 'editar') {
    const deadlineChanged = input.fecha_entrega !== undefined && input.fecha_entrega !== target.plazo;
    const pointsChanged = input.max_puntos !== undefined && input.max_puntos !== Number(target.max_puntos);
    if (deadlineChanged || pointsChanged) {
      const [sent] = await conn.execute<RowDataPacket[]>(
        "SELECT id FROM entregas WHERE id_tarea=? AND estado<>'pendiente' LIMIT 1 LOCK IN SHARE MODE", [task]);
      if (sent.length) throw new WorkError(409, 'No se puede cambiar el plazo ni el puntaje máximo de una tarea que ya tiene entregas.');
    }
    const date = deadlineChanged ? await futureDeadline(conn, input.fecha_entrega!) : null;
    await conn.execute(`
      UPDATE tareas SET titulo=?,descripcion=?,fecha_entrega=COALESCE(?,fecha_entrega),
        max_puntos=COALESCE(?,max_puntos) WHERE id=? AND id_curso=?
    `, [input.titulo, input.descripcion || null, date, pointsChanged ? input.max_puntos : null, task, course]);
  } else {
    await conn.execute('UPDATE tareas SET activo=? WHERE id=? AND id_curso=?',
      [Number(input.accion === 'reactivar'), task, course]);
  }
  await conn.commit();
  return res.json({ ok: true });
}

async function gradeSubmission(conn: PoolConnection, req: NextApiRequest, res: NextApiResponse, course: number, teacher: number) {
  const task = id.parse(req.query.tarea);
  const delivery = id.parse(req.query.entrega);
  const input = gradingSchema.parse(req.body);
  await conn.beginTransaction();
  await lockCourse(conn, course);
  await teacherCourse(conn, course, teacher);
  const [[target]] = await conn.execute<RowDataPacket[]>(
    'SELECT max_puntos FROM tareas WHERE id=? AND id_curso=? AND activo=1 FOR UPDATE', [task, course]);
  if (!target) throw unavailable();
  const [rows] = await conn.execute<RowDataPacket[]>(`
    SELECT e.id,e.estado,e.puntos_obtenidos,e.retroaliment,s.id_usuario ${submittedFrom}
    WHERE e.id=? AND t.id=? AND c.id=? AND c.id_profesor=?
      AND e.estado IN ('entregado','tardio','calificado') LOCK IN SHARE MODE
  `, [delivery, task, course, teacher]);
  const previous = rows[0];
  if (!previous) throw new WorkError(404, 'No hay una entrega disponible para calificar.');
  if (input.puntos_obtenidos > Number(target.max_puntos)) {
    throw new WorkError(400, `El puntaje no puede superar el máximo de la tarea (${Number(target.max_puntos)}).`);
  }
  const feedback = input.retroaliment || null;
  if (previous.estado !== 'calificado' || previous.puntos_obtenidos === null ||
      Number(previous.puntos_obtenidos) !== input.puntos_obtenidos || previous.retroaliment !== feedback) {
    await conn.execute("UPDATE entregas SET puntos_obtenidos=?,retroaliment=?,estado='calificado' WHERE id=?",
      [input.puntos_obtenidos, feedback, delivery]);
    const href = taskNoticeHref(course, task);
    const [existing] = await conn.execute<RowDataPacket[]>(`
      SELECT CAST(id AS CHAR) AS id FROM notificaciones
      WHERE id_usuario=? AND tipo='otro' AND titulo=? AND url_accion=? LIMIT 1 FOR UPDATE
    `, [previous.id_usuario, taskReviewedTitle, href]);
    if (existing[0]) await conn.execute('UPDATE notificaciones SET leida=0,fecha_lectura=NULL,created_at=CURRENT_TIMESTAMP WHERE id=CAST(? AS UNSIGNED)', [existing[0].id]);
    else await conn.execute(`
      INSERT INTO notificaciones (id_usuario,tipo,titulo,mensaje,url_accion)
      SELECT id,'otro',?,?,? FROM usuarios WHERE id=? AND rol='estudiante' AND deleted_at IS NULL
    `, [taskReviewedTitle, taskReviewedTitle, href, previous.id_usuario]);
  }
  await conn.commit();
  return res.json({ estado: 'calificado' });
}

function decodeFile(encoded: string) {
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.length > maxTaskFileSize || bytes.toString('base64') !== encoded) throw new WorkError(400, 'Archivo inválido o mayor a 4 MB.');
  const signature = bytes.subarray(0, 8).toString('hex');
  const extension = signature.startsWith('255044462d') ? 'pdf' : signature.startsWith('ffd8ff') ? 'jpg' : signature === '89504e470d0a1a0a' ? 'png' : null;
  if (!extension) throw new WorkError(400, 'Solo se admiten archivos PDF, JPEG o PNG.');
  return { bytes, extension };
}

async function existingSubmission(conn: PoolConnection, task: number, student: number, lock: boolean) {
  const [rows] = await conn.execute<RowDataPacket[]>(
    'SELECT id,estado,archivo_url FROM entregas WHERE id_tarea=? AND id_estudiante=?' + (lock ? ' FOR UPDATE' : ''),
    [task, student]);
  return rows[0];
}

async function submit(conn: PoolConnection, req: NextApiRequest, res: NextApiResponse, course: number, task: number, student: number, storage: TaskAttachmentStorage) {
  const input = submissionSchema.parse(req.body);
  const existing = await existingSubmission(conn, task, student, false);
  if (existing && existing.estado !== 'pendiente') throw duplicate();
  let url: string | null = null;
  if (input.archivo) {
    const { bytes, extension } = decodeFile(input.archivo);
    try { url = await storage.upload(bytes, extension); }
    catch { throw new WorkError(503, 'No se pudo guardar el archivo privado. Reintenta o envía solo la respuesta.'); }
  }
  let late = false;
  try {
    await conn.beginTransaction();
    const year = await lockCourse(conn, course);
    await conn.execute('SELECT id FROM matriculas WHERE id_estudiante=? AND anio=? FOR UPDATE', [student, year]);
    if (!await studentCourseDetail(conn, student, course)) throw unavailable();
    const [[target]] = await conn.execute<RowDataPacket[]>(`
      SELECT ${limaNow}>fecha_entrega AS tarde FROM tareas WHERE id=? AND id_curso=? AND activo=1 FOR UPDATE
    `, [task, course]);
    if (!target) throw unavailable();
    late = Boolean(Number(target.tarde));
    const current = await existingSubmission(conn, task, student, true);
    if (current && current.estado !== 'pendiente') throw duplicate();
    const status = late ? 'tardio' : 'entregado';
    let delivery: number;
    if (current) {
      await conn.execute(`
      UPDATE entregas SET fecha_entrega=${limaNow},archivo_url=COALESCE(?,archivo_url),comentario=?,estado=? WHERE id=?
      `, [url, input.comentario || null, status, current.id]);
      delivery = current.id;
    } else {
      const [inserted] = await conn.execute<ResultSetHeader>(`
        INSERT INTO entregas (id_tarea,id_estudiante,fecha_entrega,archivo_url,comentario,estado)
        VALUES (?,?,${limaNow},?,?,?)
      `, [task, student, url, input.comentario || null, status]);
      delivery = inserted.insertId;
    }
    await conn.execute(`
      INSERT INTO notificaciones (id_usuario,tipo,titulo,mensaje,url_accion)
      SELECT u.id,'otro',?,?,? FROM cursos c
      JOIN profesores p ON p.id=c.id_profesor AND p.activo=1 AND p.deleted_at IS NULL
      JOIN usuarios u ON u.id=p.id_usuario AND u.rol='docente' AND u.activo=1 AND u.deleted_at IS NULL
      WHERE c.id=?
    `, [taskSubmittedTitle, taskSubmittedTitle, deliveryNoticeHref(course, task, delivery), course]);
    await conn.commit();
    if (current?.archivo_url && url) await storage.remove(current.archivo_url).catch(() => console.error('No se pudo limpiar un adjunto anterior.'));
  } catch (error) {
    await conn.rollback().catch(() => undefined);
    if (url) await storage.remove(url).catch(() => console.error('No se pudo limpiar un adjunto sin entrega.'));
    throw error;
  }
  return res.status(201).json({ estado: late ? 'tardio' : 'entregado' });
}

export function createCourseWorkHandler(storage: TaskAttachmentStorage = configuredTaskStorage()) {
  return async function handler(req: NextApiRequest, res: NextApiResponse) {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    if (req.method !== 'GET' && req.method !== 'POST' && req.method !== 'PATCH') {
      res.setHeader('Allow', 'GET, POST, PATCH');
      return res.status(405).json({ error: 'Método no permitido.' });
    }
    let conn: PoolConnection | undefined;
    try {
      conn = await getConnection();
      const user = await getSessionUser(conn, req);
      if (!user) return res.status(401).json({ error: 'Sesión inválida o expirada.' });
      if (user.profile_id === null || !['docente', 'estudiante'].includes(user.rol)) {
        return res.status(403).json({ error: 'No tienes acceso a las tareas de este curso.' });
      }
      const course = id.parse(req.query.curso);
      const profile = user.profile_id;
      if (req.method === 'PATCH') {
        if (user.rol !== 'docente') return res.status(403).json({ error: 'Solo el docente asignado puede modificar esta tarea o calificar sus entregas.' });
        return req.query.entrega === undefined
          ? await changeTask(conn, req, res, course, profile)
          : await gradeSubmission(conn, req, res, course, profile);
      }
      if (user.rol === 'docente') return req.method === 'POST'
        ? await publish(conn, req, res, course, profile)
        : await teacherRead(conn, req, res, course, profile, storage);
      const task = id.parse(req.query.tarea);
      if (!await studentCourseDetail(conn, profile, course)) throw unavailable();
      await taskInCourse(conn, course, task, req.method === 'POST');
      if (req.method === 'POST') return await submit(conn, req, res, course, task, profile, storage);
      if (req.query.archivo !== '1') throw unavailable();
      const delivery = await existingSubmission(conn, task, profile, false);
      if (!delivery?.archivo_url || delivery.estado === 'pendiente') throw unavailable();
      return await sendAttachment(res, delivery.archivo_url, storage);
    } catch (error) {
      await conn?.rollback().catch(() => undefined);
      if (error instanceof WorkError) return res.status(error.status).json({ error: error.message });
      if (error instanceof TaskAttachmentNotFound) return res.status(404).json({ error: 'El adjunto no está disponible en esta instancia.' });
      if (error instanceof ZodError) return res.status(400).json({ error: error.issues[0]?.message ?? 'Datos inválidos.' });
      const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
      if (code === 'ER_DUP_ENTRY') return res.status(409).json({ error: duplicate().message });
      if (code === 'ER_LOCK_DEADLOCK' || code === 'ER_LOCK_WAIT_TIMEOUT') return res.status(409).json({ error: 'Hay otra operación en curso. Vuelve a intentar.' });
      console.error('Error en tareas del curso:', code ?? 'operación fallida');
      return res.status(500).json({ error: 'No se pudo completar la operación de tareas.' });
    } finally { conn?.release(); }
  };
}

export default createCourseWorkHandler();
