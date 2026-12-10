import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { getConnection } from '@/lib/db';
import { requireAdmin } from '@/lib/session';
import { documentSchema, maxFileSize, profileRole, profileSchema, recordId, relationshipSchema } from '@/lib/school-records';
import { privateStorage, type DocumentStorage } from '@/lib/school-record-storage';

export const config = { api: { bodyParser: { sizeLimit: '6mb' } } };
const tables = { estudiante: 'estudiantes', apoderado: 'apoderados' } as const;
type Role = keyof typeof tables;
class RecordError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}
const missing = () => new RecordError(404, 'No se encontró el registro.');
const queryId = (value: unknown) => recordId.parse(typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value);

async function profile(conn: PoolConnection, role: Role, id: number, lock = false) {
  const [rows] = await conn.execute<RowDataPacket[]>(`
    SELECT p.id_usuario, u.activo FROM ${tables[role]} p JOIN usuarios u ON u.id=p.id_usuario
    WHERE p.id=? AND p.deleted_at IS NULL AND u.deleted_at IS NULL AND u.rol=? ${lock ? 'FOR UPDATE' : ''}
  `, [id, role]);
  if (!rows[0]) throw missing();
  return rows[0];
}

async function audit(conn: PoolConnection, admin: number, user: number, action: string, detail: string) {
  await conn.execute('INSERT INTO bitacora_usuarios (id_admin,id_usuario_obj,accion,detalle) VALUES (?,?,?,?)',
    [admin, user, action, detail]);
}

async function profiles(conn: PoolConnection, req: NextApiRequest, res: NextApiResponse, admin: number) {
  if (req.method === 'GET') {
    const role = profileRole.parse(req.query.rol);
    const fields = role === 'estudiante'
      ? "p.codigo_siagie, DATE_FORMAT(p.fecha_nacimiento, '%Y-%m-%d') AS fecha_nacimiento, p.genero, p.telefono, p.foto_url"
      : 'p.telefono_celular, p.telefono_fijo, p.email_contacto, p.ocupacion';
    const [rows] = await conn.execute<RowDataPacket[]>(`
      SELECT p.id, p.dni, p.nombre, p.apellido_paterno, p.apellido_materno, p.direccion,
        u.email, u.rol, u.activo, ${fields}
      FROM ${tables[role]} p JOIN usuarios u ON u.id=p.id_usuario
      WHERE p.deleted_at IS NULL AND u.deleted_at IS NULL AND u.rol=?
      ORDER BY p.apellido_paterno, p.apellido_materno, p.nombre, p.id
    `, [role]);
    return res.json(rows);
  }
  const data = profileSchema.parse(req.body);
  const create = req.method === 'POST';
  const id = create ? null : queryId(req.query.id);
  if (create && !data.password) throw new RecordError(400, 'Ingrese una contraseña inicial.');
  const hash = create ? await bcrypt.hash(data.password!, 12) : null;
  await conn.beginTransaction();
  const apellidos = [data.apellido_paterno, data.apellido_materno].filter(Boolean).join(' ');
  if (apellidos.length > 150) throw new RecordError(400, 'Los apellidos juntos no pueden superar 150 caracteres.');
  const account = [data.nombre, apellidos, data.email.toLowerCase()];
  let userId: number;
  if (id === null) {
    const [created] = await conn.execute<ResultSetHeader>(
      'INSERT INTO usuarios (nombre,apellidos,email,password_hash,rol) VALUES (?,?,?,?,?)', [...account, hash, data.rol]);
    userId = created.insertId;
  } else {
    userId = (await profile(conn, data.rol, id, true)).id_usuario;
    await conn.execute('UPDATE usuarios SET nombre=?, apellidos=?, email=? WHERE id=?', [...account, userId]);
  }
  const commonFields = 'dni=?, nombre=?, apellido_paterno=?, apellido_materno=?, direccion=?';
  const commonValues = [data.dni, data.nombre, data.apellido_paterno, data.apellido_materno, data.direccion || null];
  const specific = data.rol === 'estudiante'
    ? { sql: 'codigo_siagie=?, fecha_nacimiento=?, genero=?, telefono=?, foto_url=?',
        values: [data.codigo_siagie || null, data.fecha_nacimiento, data.genero, data.telefono || null, data.foto_url || null] }
    : { sql: 'telefono_celular=?, telefono_fijo=?, email_contacto=?, ocupacion=?',
        values: [data.telefono_celular || null, data.telefono_fijo || null, data.email_contacto || null, data.ocupacion || null] };
  const [result] = await conn.execute<ResultSetHeader>(id === null
    ? `INSERT INTO ${tables[data.rol]} SET ${commonFields}, ${specific.sql}, id_usuario=?`
    : `UPDATE ${tables[data.rol]} SET ${commonFields}, ${specific.sql} WHERE id=?`,
  [...commonValues, ...specific.values, id ?? userId]);
  await audit(conn, admin, userId, create ? 'crear_usuario' : 'editar_usuario', `Ficha de ${data.rol} ${create ? 'creada' : 'actualizada'}.`);
  await conn.commit();
  return res.status(create ? 201 : 200).json({ id: id ?? result.insertId, id_usuario: userId });
}

async function links(conn: PoolConnection, req: NextApiRequest, res: NextApiResponse, admin: number) {
  if (req.method === 'GET') {
    const role = profileRole.parse(req.query.rol);
    const id = queryId(req.query.id);
    await profile(conn, role, id);
    const studentSide = role === 'estudiante';
    const otherSide = studentSide ? 'apoderado' : 'estudiante';
    const [rows] = await conn.execute<RowDataPacket[]>(`
      SELECT r.*, p.dni, CONCAT_WS(' ',p.apellido_paterno,p.apellido_materno,p.nombre) AS nombre, u.activo AS cuenta_activa
      FROM apoderado_estudiante r JOIN ${tables[otherSide]} p ON p.id=r.id_${otherSide}
      JOIN usuarios u ON u.id=p.id_usuario
      WHERE r.id_${role}=? AND p.deleted_at IS NULL AND u.deleted_at IS NULL AND u.rol=?
      ORDER BY r.activo DESC, nombre
    `, [id, otherSide]);
    return res.json(rows);
  }
  await conn.beginTransaction();
  if (req.method === 'DELETE') {
    const id = queryId(req.query.id);
    const [rows] = await conn.execute<RowDataPacket[]>('SELECT id_estudiante, id_apoderado FROM apoderado_estudiante WHERE id=? AND activo=1 FOR UPDATE', [id]);
    if (!rows[0]) throw missing();
    const guardian = await profile(conn, 'apoderado', rows[0].id_apoderado);
    await conn.execute('UPDATE apoderado_estudiante SET activo=0 WHERE id=?', [id]);
    await audit(conn, admin, guardian.id_usuario, 'desvincular_apoderado', `Vínculo revocado para estudiante #${rows[0].id_estudiante}.`);
  } else {
    const v = relationshipSchema.parse(req.body);
    const student = await profile(conn, 'estudiante', v.id_estudiante, true);
    const guardian = await profile(conn, 'apoderado', v.id_apoderado, true);
    if (!student.activo || !guardian.activo) throw new RecordError(409, 'Ambas cuentas deben estar activas para guardar el vínculo.');
    const access = [v.parentesco, +v.es_apoderado_legal, +v.puede_ver_pagos, +v.puede_ver_notas,
      +v.puede_ver_asistencia, +v.puede_ver_obs];
    await conn.execute(`
      INSERT INTO apoderado_estudiante (id_estudiante,id_apoderado,parentesco,es_apoderado_legal,
        puede_ver_pagos,puede_ver_notas,puede_ver_asistencia,puede_ver_obs)
      VALUES (?,?,?,?,?,?,?,?)
      ON DUPLICATE KEY UPDATE parentesco=?, es_apoderado_legal=?, puede_ver_pagos=?, puede_ver_notas=?,
        puede_ver_asistencia=?, puede_ver_obs=?, activo=1
    `, [v.id_estudiante, v.id_apoderado, ...access, ...access]);
    await audit(conn, admin, guardian.id_usuario, 'vincular_apoderado', `Vínculo y permisos guardados para estudiante #${v.id_estudiante}.`);
  }
  await conn.commit();
  return res.json({ ok: true });
}

function fileExtension(bytes: Buffer) {
  if (bytes.subarray(0, 5).toString('ascii') === '%PDF-') return 'pdf';
  if (bytes.subarray(0, 3).toString('hex') === 'ffd8ff') return 'jpg';
  if (bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a') return 'png';
  throw new RecordError(400, 'Solo se admiten archivos PDF, JPEG o PNG.');
}

async function documents(conn: PoolConnection, req: NextApiRequest, res: NextApiResponse, admin: number, storage: DocumentStorage) {
  const studentId = queryId(req.query.estudiante);
  await profile(conn, 'estudiante', studentId);
  if (req.method === 'GET' && req.query.id === undefined) {
    const [rows] = await conn.execute<RowDataPacket[]>(`
      SELECT d.id, d.id_estudiante, d.tipo, d.nombre_archivo, d.anio_escolar, d.observacion,
        DATE_FORMAT(d.fecha_subida, '%Y-%m-%d') AS fecha, CONCAT_WS(' ',u.nombre,u.apellidos) AS autor
      FROM documentos_estudiante d LEFT JOIN usuarios u ON u.id=d.id_subido_por
      WHERE d.id_estudiante=? ORDER BY d.fecha_subida DESC,d.id DESC
    `, [studentId]);
    return res.json(rows);
  }
  if (req.method === 'POST') {
    const data = documentSchema.parse({ ...req.body, id_estudiante: studentId });
    const encoded = z.string().min(4).max(Math.ceil(maxFileSize / 3) * 4)
      .regex(/^[A-Za-z0-9+/]+={0,2}$/).parse(req.body?.archivo);
    const bytes = Buffer.from(encoded, 'base64');
    if (bytes.length > maxFileSize || bytes.toString('base64') !== encoded) throw new RecordError(400, 'Archivo inválido o mayor a 4 MB.');
    const url = await storage.upload(bytes, fileExtension(bytes));
    try {
      await conn.beginTransaction();
      await profile(conn, 'estudiante', studentId, true);
      const [result] = await conn.execute<ResultSetHeader>(`
        INSERT INTO documentos_estudiante (id_estudiante,tipo,nombre_archivo,url_archivo,anio_escolar,id_subido_por,observacion)
        VALUES (?,?,?,?,?,?,?)
      `, [studentId, data.tipo, data.nombre_archivo, url, data.anio_escolar ?? null, admin, data.observacion || null]);
      await conn.commit();
      return res.status(201).json({ id: result.insertId });
    } catch (error) {
      await storage.remove(url).catch(() => console.error('No se pudo limpiar un archivo de expediente huérfano.'));
      throw error;
    }
  }
  const id = queryId(req.query.id);
  if (req.method !== 'GET') await conn.beginTransaction();
  const [rows] = await conn.execute<RowDataPacket[]>(
    'SELECT url_archivo FROM documentos_estudiante WHERE id=? AND id_estudiante=?' + (req.method === 'GET' ? '' : ' FOR UPDATE'), [id, studentId]);
  if (!rows[0]) throw missing();
  if (req.method === 'GET') return res.redirect(302, storage.download(rows[0].url_archivo));
  if (req.method === 'PATCH') {
    const data = documentSchema.parse({ ...req.body, id_estudiante: studentId });
    await conn.execute('UPDATE documentos_estudiante SET tipo=?, nombre_archivo=?, anio_escolar=?, observacion=? WHERE id=?',
      [data.tipo, data.nombre_archivo, data.anio_escolar ?? null, data.observacion || null, id]);
  } else {
    await storage.remove(rows[0].url_archivo);
    await conn.execute('DELETE FROM documentos_estudiante WHERE id=?', [id]);
  }
  await conn.commit();
  return res.json({ ok: true });
}

const methods = { perfiles: ['GET', 'POST', 'PUT'], vinculos: ['GET', 'PUT', 'DELETE'], documentos: ['GET', 'POST', 'PATCH', 'DELETE'] };

export function schoolRecordsHandler(storage: DocumentStorage) {
  return async (req: NextApiRequest, res: NextApiResponse) => {
    res.setHeader('Cache-Control', 'private, no-store');
    res.setHeader('Referrer-Policy', 'no-referrer');
    let conn: PoolConnection | undefined;
    let resource: keyof typeof methods | undefined;
    try {
      resource = z.enum(['perfiles', 'vinculos', 'documentos']).parse(req.query.recurso ?? 'perfiles');
      if (!methods[resource].includes(req.method ?? '')) {
        res.setHeader('Allow', methods[resource].join(', '));
        return res.status(405).json({ error: 'Método no permitido.' });
      }
      conn = await getConnection();
      const admin = await requireAdmin(conn, req, res);
      if (!admin) return;
      if (resource === 'perfiles') return await profiles(conn, req, res, admin.id);
      if (resource === 'vinculos') return await links(conn, req, res, admin.id);
      return await documents(conn, req, res, admin.id, storage);
    } catch (error) {
      await conn?.rollback().catch(() => undefined);
      if (error instanceof RecordError) return res.status(error.status).json({ error: error.message });
      if (error instanceof z.ZodError) {
        const issue = error.issues[0];
        return res.status(400).json({ error: `Revise ${issue.path.join('.') || 'los datos'}: ${issue.message}` });
      }
      const code = error && typeof error === 'object' && 'code' in error ? error.code : undefined;
      if (resource === 'perfiles' && code === 'ER_DUP_ENTRY') {
        return res.status(409).json({ error: 'El DNI, correo o código SIAGIE ya está registrado.' });
      }
      console.error('Error en fichas escolares:', resource, code ?? (error instanceof Error ? error.name : 'operación fallida'));
      const message = resource === 'vinculos' ? 'No se pudo completar la operación del vínculo. Intente de nuevo o contacte a soporte.' :
        resource === 'documentos' ? 'No se pudo completar la operación del expediente. Si estaba usando un archivo, verifique el almacenamiento privado.' :
          'No se pudo completar la operación de la ficha escolar.';
      return res.status(500).json({ error: message });
    } finally { conn?.release(); }
  };
}

export default schoolRecordsHandler(privateStorage);
