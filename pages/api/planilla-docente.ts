import type { NextApiRequest, NextApiResponse } from 'next';
import type { PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { ZodError } from 'zod';
import { getConnection } from '@/lib/db';
import { requireAdmin } from '@/lib/session';
import { payrollAction, payrollMonth, payrollYear, type PayrollHours, type PayrollPayment } from '@/lib/teacher-payroll';

class PayrollError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}
const conflict = (message: string) => new PayrollError(409, message);
const invalid = (message: string) => new PayrollError(400, message);
const clock = "DATE_FORMAT(UTC_TIMESTAMP() - INTERVAL 5 HOUR,'%Y-%m-%d')";
const iso = (field: string) => `DATE_FORMAT(${field},'%Y-%m-%d')`;

function monthDates(year: number, month: number) {
  const start = `${year}-${String(month).padStart(2, '0')}-01`;
  const end = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
  return { start, end };
}

async function currentDay(conn: PoolConnection) {
  const [rows] = await conn.query<RowDataPacket[]>(`SELECT ${clock} AS hoy`);
  return rows[0].hoy as string;
}

async function list(conn: PoolConnection, req: NextApiRequest, res: NextApiResponse) {
  const [years] = await conn.query<RowDataPacket[]>('SELECT anio,activo FROM anio_escolar_config ORDER BY activo DESC,anio DESC');
  const today = await currentDay(conn);
  const year = req.query.anio === undefined ? years[0]?.anio : payrollYear.parse(req.query.anio);
  const month = req.query.mes === undefined ? Number(today.slice(5, 7)) : payrollMonth.parse(req.query.mes);
  const [teachers] = await conn.query<RowDataPacket[]>(`
    SELECT id,dni,CONCAT_WS(' ',apellido_paterno,apellido_materno,nombre) AS nombre
    FROM v_profesores_activos ORDER BY nombre,id
  `);
  let contracts: RowDataPacket[] = [];
  if (year !== undefined) {
    const { start, end } = monthDates(year, month);
    [contracts] = await conn.execute<RowDataPacket[]>(`
      SELECT c.id,c.id_profesor,c.anio,c.tipo_contrato,c.sueldo_mensual,c.tarifa_hora,c.horas_max_mes,c.activo,c.observaciones,
        ${iso('c.fecha_inicio')} AS fecha_inicio,${iso('c.fecha_fin')} AS fecha_fin,
        CONCAT_WS(' ',t.apellido_paterno,t.apellido_materno,t.nombre) AS nombre,t.dni,
        (c.activo=1 AND c.fecha_inicio<=? AND (c.fecha_fin IS NULL OR c.fecha_fin>=?) AND GREATEST(c.fecha_inicio,?)<=?) AS mes_habilitado,
        (EXISTS(SELECT 1 FROM horas_docentes x WHERE x.id_contrato=c.id) OR
          EXISTS(SELECT 1 FROM pagos_docentes x WHERE x.id_contrato=c.id)) AS con_movimientos,
        h.horas_trabajadas,h.estado AS estado_horas,h.observacion AS observacion_horas,
        CASE WHEN c.tipo_contrato='sueldo_fijo' THEN c.sueldo_mensual
          WHEN h.estado='aprobado' THEN ROUND(h.horas_trabajadas*c.tarifa_hora,2) END AS base,
        p.id AS id_pago,p.monto_base,p.monto_neto,p.descuentos,p.bonificaciones,${iso('p.fecha_pago')} AS fecha_pago,
        p.metodo_pago,p.numero_operacion
      FROM contratos_docentes c JOIN profesores t ON t.id=c.id_profesor
      LEFT JOIN horas_docentes h ON h.id_contrato=c.id AND h.anio=c.anio AND h.mes=? AND h.fecha_desde IS NULL
      LEFT JOIN pagos_docentes p ON p.id_contrato=c.id AND p.anio=c.anio AND p.mes=? AND p.id_horas IS NULL
      WHERE c.anio=? ORDER BY nombre,c.id
    `, [end, start, start, today, month, month, year]);
    const [hours] = await conn.execute<(RowDataPacket & PayrollHours)[]>(`
      SELECT h.id,h.id_contrato,${iso('h.fecha_desde')} AS desde,${iso('h.fecha_hasta')} AS hasta,
        h.horas_trabajadas AS horas,h.estado,h.observacion,
        COALESCE(p.id,legacy.id) AS id_pago,ROUND(c.tarifa_hora*h.horas_trabajadas,2) AS base
      FROM horas_docentes h JOIN contratos_docentes c ON c.id=h.id_contrato
      LEFT JOIN pagos_docentes p ON p.id_horas=h.id
      LEFT JOIN pagos_docentes legacy ON h.fecha_desde IS NULL AND legacy.id_horas IS NULL
        AND legacy.id_contrato=h.id_contrato AND legacy.mes=h.mes AND legacy.anio=h.anio
      WHERE h.anio=? AND h.mes=? ORDER BY h.fecha_desde,h.id
    `, [year, month]);
    const [payments] = await conn.execute<(RowDataPacket & PayrollPayment)[]>(`
      SELECT id,id_contrato,id_horas,${iso('fecha_pago')} AS fecha,metodo_pago AS metodo,numero_operacion AS referencia,
        monto_base AS base,monto_neto AS neto,descuentos,bonificaciones
      FROM pagos_docentes WHERE anio=? AND mes=? ORDER BY fecha_pago,id
    `, [year, month]);
    const lookup = new Map(contracts.map(row => {
      row.tramos = [];
      row.pagos = [];
      return [row.id, row];
    }));
    for (const batch of hours) lookup.get(batch.id_contrato)?.tramos.push(batch);
    for (const payment of payments) lookup.get(payment.id_contrato)?.pagos.push(payment);
  }
  res.json({ years, teachers, contracts, today });
}

type Action = ReturnType<typeof payrollAction.parse>;
async function saveContract(conn: PoolConnection, v: Extract<Action, { action: 'contrato' }>) {
  if (!v.fecha_inicio.startsWith(`${v.anio}-`) || (v.fecha_fin && (!v.fecha_fin.startsWith(`${v.anio}-`) || v.fecha_fin < v.fecha_inicio))) {
    throw invalid('Las fechas deben pertenecer al año del contrato y la fecha final no puede preceder al inicio.');
  }
  if (v.tipo === 'sueldo_fijo' && v.horas_max_mes !== undefined) throw invalid('El máximo de horas solo aplica a contratos por horas.');
  if (v.id) {
    const [rows] = await conn.execute<RowDataPacket[]>('SELECT id_profesor,anio FROM contratos_docentes WHERE id=? FOR UPDATE', [v.id]);
    if (!rows[0]) throw new PayrollError(404, 'Contrato no encontrado.');
    if (rows[0].id_profesor !== v.id_profesor || rows[0].anio !== v.anio) throw conflict('No se puede cambiar el docente ni el año de un contrato.');
    const [movement] = await conn.execute<RowDataPacket[]>(`
      SELECT EXISTS(SELECT 1 FROM horas_docentes WHERE id_contrato=?) OR
        EXISTS(SELECT 1 FROM pagos_docentes WHERE id_contrato=?) AS usado
    `, [v.id, v.id]);
    if (movement[0].usado) throw conflict('El contrato ya tiene movimientos. No se pueden cambiar sus condiciones.');
  } else {
    const [teachers] = await conn.execute<RowDataPacket[]>('SELECT id FROM v_profesores_activos WHERE id=?', [v.id_profesor]);
    if (!teachers.length) throw conflict('El docente no tiene un perfil activo.');
    const [years] = await conn.execute<RowDataPacket[]>('SELECT anio FROM anio_escolar_config WHERE anio=?', [v.anio]);
    if (!years.length) throw invalid('Seleccione un año escolar configurado.');
  }
  const values = [v.tipo, v.tipo === 'sueldo_fijo' ? v.importe : null, v.tipo === 'por_horas' ? v.importe : null,
    v.horas_max_mes ?? null, v.fecha_inicio, v.fecha_fin ?? null, v.observaciones || null, +v.activo];
  const fields = 'tipo_contrato=?, sueldo_mensual=?, tarifa_hora=?, horas_max_mes=?, fecha_inicio=?, fecha_fin=?, observaciones=?, activo=?';
  const [result] = v.id
    ? await conn.execute<ResultSetHeader>(`UPDATE contratos_docentes SET ${fields} WHERE id=?`, [...values, v.id])
    : await conn.execute<ResultSetHeader>(`INSERT INTO contratos_docentes SET ${fields}, id_profesor=?, anio=?`, [...values, v.id_profesor, v.anio]);
  return v.id ?? result.insertId;
}

async function monthly(conn: PoolConnection, v: Exclude<Action, { action: 'contrato' }>, admin: number) {
  // All monthly mutations lock the contract first, including concurrent attempts to pay.
  const [contracts] = await conn.execute<RowDataPacket[]>(`
    SELECT id_profesor,anio,tipo_contrato,activo,horas_max_mes,sueldo_mensual,tarifa_hora,
      ${iso('fecha_inicio')} AS inicio,${iso('fecha_fin')} AS fin
    FROM contratos_docentes WHERE id=? FOR UPDATE
  `, [v.id]);
  const c = contracts[0];
  if (!c) throw new PayrollError(404, 'Contrato no encontrado.');
  const { start, end } = monthDates(c.anio, v.mes);
  const today = await currentDay(conn);
  if (!c.activo || c.inicio > end || (c.fin && c.fin < start) || start > today || c.inicio > today) {
    throw conflict('El contrato no está habilitado para ese mes.');
  }
  const key = [v.id, v.mes, c.anio];
  const [paid] = await conn.execute<RowDataPacket[]>(
    'SELECT id FROM pagos_docentes WHERE id_contrato=? AND mes=? AND anio=? AND id_horas IS NULL', key);
  if (paid.length) throw conflict('Ya se registró el pago de ese contrato y mes.');
  if (v.action !== 'pagar' && c.tipo_contrato !== 'por_horas') throw conflict('El contrato de sueldo fijo no registra horas en planilla.');
  if (v.id_horas && c.tipo_contrato !== 'por_horas') throw invalid('El sueldo fijo no se vincula a tramos de horas.');
  const [batches] = await conn.execute<(RowDataPacket & Omit<PayrollHours, 'id_contrato' | 'id_pago' | 'base'>)[]>(`
    SELECT id,estado,horas_trabajadas AS horas,observacion,${iso('fecha_desde')} AS desde,${iso('fecha_hasta')} AS hasta
    FROM horas_docentes WHERE id_contrato=? AND mes=? AND anio=?
  `, key);
  const legacy = batches.find(batch => batch.desde === null);
  const hours = v.id_horas ? batches.find(batch => batch.id === v.id_horas) : v.action === 'horas' && v.desde ? undefined : legacy;
  if (v.id_horas && !hours) throw new PayrollError(404, 'El tramo no pertenece a este contrato y mes.');
  if (hours?.desde) {
    const [linked] = await conn.execute<RowDataPacket[]>('SELECT id FROM pagos_docentes WHERE id_horas=?', [hours.id]);
    if (linked.length) throw conflict('Las horas de ese tramo ya se pagaron.');
  }
  if (v.action === 'horas') {
    if (hours && !['borrador', 'rechazado'].includes(hours.estado)) throw conflict('Las horas enviadas o aprobadas ya no se pueden editar.');
    const earliest = c.inicio > start ? c.inicio : start;
    const latest = [end, c.fin ?? end, today].sort()[0];
    const { desde, hasta } = v;
    const oldMonthly = !!hours && hours.desde === null;
    if (oldMonthly ? (desde || hasta) : (!desde || !hasta || desde > hasta || desde < earliest || hasta > latest)) {
      throw invalid(oldMonthly ? 'Este registro histórico se conserva como mensual.' :
        'Indique un rango trabajado válido dentro del mes, la vigencia del contrato y hasta hoy.');
    }
    if (!oldMonthly && legacy) throw conflict('Este mes ya tiene horas mensuales. Termine la liquidación con ese registro.');
    const others = batches.filter(batch => batch.id !== hours?.id);
    if (desde && hasta && others.some(batch => batch.desde && batch.hasta && batch.desde <= hasta && batch.hasta >= desde)) {
      throw conflict('El rango se cruza con un tramo de horas ya registrado.');
    }
    const totalTenths = others.filter(batch => batch.estado !== 'rechazado')
      .reduce((sum, batch) => sum + Math.round(Number(batch.horas) * 10), Math.round(Number(v.horas) * 10));
    if (c.horas_max_mes !== null && totalTenths > Math.round(Number(c.horas_max_mes) * 10)) {
      throw invalid('La suma de los tramos supera el máximo mensual del contrato.');
    }
    if (v.enviar && Number(v.horas) <= 0) throw invalid('Registre horas positivas para enviarlas.');
    const status = v.enviar ? 'enviado' : 'borrador';
    if (hours) {
      await conn.execute(`
        UPDATE horas_docentes SET horas_trabajadas=?,estado=?,observacion=?,fecha_desde=?,fecha_hasta=?,
          id_aprobador=NULL,fecha_aprobacion=NULL WHERE id=?
      `, [v.horas, status, v.observacion || null, desde ?? null, hasta ?? null, hours.id]);
      return { id: hours.id as number, created: false };
    }
    const [insert] = await conn.execute<ResultSetHeader>(`
      INSERT INTO horas_docentes (id_contrato,mes,anio,horas_trabajadas,estado,observacion,fecha_desde,fecha_hasta)
      VALUES (?,?,?,?,?,?,?,?)
    `, [...key, v.horas, status, v.observacion || null, desde, hasta]);
    return { id: insert.insertId, created: true };
  }
  if (v.action === 'revisar') {
    if (hours?.estado !== 'enviado') throw conflict('Solo se pueden revisar horas enviadas.');
    if (!v.aprobar && !v.observacion) throw invalid('Indique el motivo del rechazo.');
    await conn.execute('UPDATE horas_docentes SET estado=?,id_aprobador=?,fecha_aprobacion=IF(?,NOW(),NULL),observacion=? WHERE id=?',
      [v.aprobar ? 'aprobado' : 'rechazado', admin, +v.aprobar, v.observacion || hours.observacion, hours.id]);
    return { id: hours.id as number, created: false };
  }
  if (v.fecha_pago > today || v.fecha_pago < (hours?.hasta ?? (c.inicio > start ? c.inicio : start))) {
    throw invalid('La fecha del pago no puede ser anterior al período liquidado ni estar en el futuro.');
  }
  if (c.tipo_contrato === 'por_horas' && hours?.estado !== 'aprobado') throw conflict('Seleccione un tramo con horas aprobadas antes de registrar el pago.');
  if (c.tipo_contrato === 'sueldo_fijo' && (c.inicio > start || (c.fin && c.fin < end)) && !v.confirmar_mes_parcial) {
    throw invalid('Confirme el pago de un mes parcial. La base no se prorratea automáticamente.');
  }
  const [amounts] = await conn.execute<RowDataPacket[]>(`
    SELECT CAST(${c.tipo_contrato === 'sueldo_fijo' ? '?' : 'ROUND(CAST(? AS DECIMAL(8,2))*CAST(? AS DECIMAL(5,1)),2)'} AS DECIMAL(12,2)) AS base
  `, c.tipo_contrato === 'sueldo_fijo' ? [c.sueldo_mensual] : [c.tarifa_hora, hours?.horas]);
  const base = Math.round(Number(amounts[0].base) * 100);
  const net = base - Math.round(Number(v.descuentos) * 100) + Math.round(Number(v.bonificaciones) * 100);
  if (base > 99999999 || net <= 0 || net > 99999999) throw invalid('El pago neto debe ser positivo y no superar S/ 999 999,99.');
  const [result] = await conn.execute<ResultSetHeader>(`
    INSERT INTO pagos_docentes (id_profesor,id_contrato,mes,anio,id_horas,monto_base,descuentos,bonificaciones,
      fecha_pago,metodo_pago,numero_operacion,id_usuario_reg) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)
  `, [c.id_profesor, ...key, hours?.desde ? hours.id : null, amounts[0].base, v.descuentos, v.bonificaciones,
    v.fecha_pago, v.metodo_pago, v.numero_operacion || null, admin]);
  return { id: result.insertId, created: true };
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
    const admin = await requireAdmin(conn, req, res);
    if (!admin) return;
    if (req.method === 'GET') { await list(conn, req, res); return; }
    const v = payrollAction.parse(req.body);
    await conn.query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
    await conn.beginTransaction();
    const result = v.action === 'contrato' ? { id: await saveContract(conn, v), created: !v.id } : await monthly(conn, v, admin.id);
    await conn.commit();
    res.status(result.created ? 201 : 200).json({ id: result.id });
  } catch (error) {
    await conn?.rollback().catch(() => undefined);
    if (error instanceof PayrollError) res.status(error.status).json({ error: error.message });
    else if (error instanceof ZodError) res.status(400).json({ error: error.issues[0]?.message ?? 'Datos inválidos.' });
    else if (error && typeof error === 'object' && 'code' in error && error.code === 'ER_DUP_ENTRY') {
      res.status(409).json({ error: 'Ya existe un registro para ese docente, tramo o período.' });
    } else if (error && typeof error === 'object' && 'code' in error && error.code === 'ER_BAD_FIELD_ERROR') {
      res.status(503).json({ error: 'Aplica la migración 005 de planilla antes de usar esta sección.' });
    } else {
      console.error('Error registrando planilla:', error instanceof Error ? error.name : 'operación fallida');
      res.status(500).json({ error: 'No se pudo completar la operación de planilla.' });
    }
  } finally { conn?.release(); }
}
