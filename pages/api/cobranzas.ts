import type { NextApiRequest, NextApiResponse } from 'next';
import { initialConfig } from '@/lib/config';
import type { PoolConnection, ProcedureCallPacket, RowDataPacket } from 'mysql2/promise';
import { jsPDF } from 'jspdf';
import { ZodError, z } from 'zod';
import { getConnection } from '@/lib/db';
import { requireAdmin } from '@/lib/session';
import { effectiveDue } from '@/lib/morosidad';
import { conceptLabel, methods, money, treasuryAction, treasuryId, type TreasuryPayment } from '@/lib/treasury';

class TreasuryError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}
const enrollmentFields = `m.id, CONCAT_WS(' ',e.apellido_paterno,e.apellido_materno,e.nombre) AS nombre,
  e.dni, g.nivel, g.grado, g.seccion, m.estado`;
const enrollmentFrom = `FROM matriculas m JOIN estudiantes e ON e.id=m.id_estudiante
  JOIN grados_secciones g ON g.id=m.id_grado_seccion`;
const paymentFields = `p.id,p.id_cuota,p.recibo_numero,DATE_FORMAT(p.fecha_pago,'%Y-%m-%d %H:%i') AS fecha,
  p.monto_pagado,p.metodo_pago,p.numero_operacion,p.anulado,p.motivo_anulacion,c.tipo_cuota,c.mes,c.anio`;

async function read(conn: PoolConnection, req: NextApiRequest, res: NextApiResponse) {
  if (req.query.recibo !== undefined) {
    const id = treasuryId.parse(req.query.recibo);
    const [rows] = await conn.execute<(RowDataPacket & TreasuryPayment)[]>(`
      SELECT ${paymentFields}, CONCAT_WS(' ',e.apellido_paterno,e.apellido_materno,e.nombre) AS nombre,e.dni,
        CONCAT_WS(' ',u.nombre,u.apellidos) AS cajero, i.razon_social,i.ruc
      FROM pagos_estudiantes p JOIN cuotas_estudiante c ON c.id=p.id_cuota
      JOIN matriculas m ON m.id=c.id_matricula JOIN estudiantes e ON e.id=m.id_estudiante
      LEFT JOIN usuarios u ON u.id=p.id_usuario_cajero LEFT JOIN configuracion_colegio i ON i.id=1
      WHERE p.id=?
    `, [id]);
    const p = rows[0];
    if (!p) throw new TreasuryError(404, 'Recibo no encontrado.');
    const pdf = new jsPDF({ unit: 'mm', format: 'a5' });
    pdf.setFontSize(14);
    pdf.text(pdf.splitTextToSize(p.razon_social ?? initialConfig.name, 120), 14, 18);
    pdf.setFontSize(10);
    if (p.ruc) pdf.text('RUC: ' + p.ruc, 14, 34);
    pdf.setFontSize(16);
    pdf.text('Recibo interno de caja', 14, 46);
    pdf.setFontSize(11);
    pdf.text(p.recibo_numero, 14, 54);
    const lines = [
      'Fecha: ' + p.fecha, 'Estudiante: ' + p.nombre, 'DNI: ' + p.dni,
      'Concepto: ' + conceptLabel(p), 'Monto recibido: ' + money(p.monto_pagado),
      'Método: ' + methods[p.metodo_pago],
      ...(p.numero_operacion ? ['Operación: ' + p.numero_operacion] : []),
      ...(p.cajero ? ['Cajero: ' + p.cajero] : []),
    ];
    pdf.text(lines.flatMap((line) => pdf.splitTextToSize(line, 120) as string[]), 14, 66, { lineHeightFactor: 1.45 });
    if (p.anulado) {
      pdf.setTextColor(165, 28, 35);
      pdf.setFontSize(15);
      pdf.text('ANULADO', 14, 130);
      pdf.setFontSize(10);
      pdf.text(pdf.splitTextToSize(p.motivo_anulacion ?? '', 120), 14, 138);
    }
    pdf.setTextColor(65, 65, 65);
    pdf.setFontSize(9);
    pdf.text('Documento interno. No es un comprobante tributario.', 14, 181);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="recibo-${id}.pdf"`);
    res.send(Buffer.from(pdf.output('arraybuffer')));
    return;
  }
  if (req.query.matricula !== undefined) {
    const id = treasuryId.parse(req.query.matricula);
    const [students] = await conn.execute<RowDataPacket[]>(`SELECT ${enrollmentFields} ${enrollmentFrom} WHERE m.id=?`, [id]);
    if (!students[0]) throw new TreasuryError(404, 'Matrícula no encontrada.');
    const [cuotas] = await conn.execute<RowDataPacket[]>(`
      SELECT c.id,c.tipo_cuota,c.mes,c.anio,c.monto_original,c.descuento,c.recargo_mora,c.monto_final,c.estado,
        DATE_FORMAT(${effectiveDue},'%Y-%m-%d') AS fecha_vencimiento,
        COALESCE(a.abonado,0.00) AS abonado,
        IF(c.estado='anulado',0.00,GREATEST(c.monto_final-COALESCE(a.abonado,0.00),0.00)) AS saldo,
        (c.estado IN ('pendiente','pagado_parcial') AND ${effectiveDue}<DATE(UTC_TIMESTAMP() - INTERVAL 5 HOUR)
          AND c.monto_final>COALESCE(a.abonado,0.00)) AS vencida
      FROM cuotas_estudiante c
      LEFT JOIN (SELECT p.id_cuota,SUM(p.monto_pagado) AS abonado
        FROM pagos_estudiantes p JOIN cuotas_estudiante q ON q.id=p.id_cuota
        WHERE q.id_matricula=? AND p.anulado=0 GROUP BY p.id_cuota) a ON a.id_cuota=c.id
      WHERE c.id_matricula=? ORDER BY fecha_vencimiento,c.id
    `, [id, id]);
    const [pagos] = await conn.execute<RowDataPacket[]>(`
      SELECT ${paymentFields} FROM pagos_estudiantes p JOIN cuotas_estudiante c ON c.id=p.id_cuota
      WHERE c.id_matricula=? ORDER BY p.fecha_pago DESC,p.id DESC
    `, [id]);
    res.json({ alumno: students[0], cuotas, pagos });
    return;
  }
  const includeYears = req.query.vista === 'lista';
  const [years] = includeYears || req.query.anio === undefined
    ? await conn.query<(RowDataPacket & { anio: number; activo: number })[]>('SELECT anio,activo FROM anio_escolar_config ORDER BY activo DESC,anio DESC')
    : [[]];
  if (!includeYears && req.query.anio === undefined) {
    res.json({ years });
    return;
  }
  const year = req.query.anio === undefined ? years[0]?.anio : z.coerce.number().int().min(1901).max(2155).parse(req.query.anio);
  if (year === undefined) {
    res.json({ years, year: null, rows: [] });
    return;
  }
  const search = z.string().trim().max(100).parse(req.query.q ?? '');
  const needle = '%' + search.replace(/[!%_]/g, '!$&') + '%';
  const [rows] = await conn.execute<RowDataPacket[]>(`
    SELECT ${enrollmentFields} ${enrollmentFrom}
    WHERE m.anio=? AND g.nivel IN ('primaria','secundaria')
      AND (e.dni LIKE ? ESCAPE '!' OR CONCAT_WS(' ',e.nombre,e.apellido_paterno,e.apellido_materno) LIKE ? ESCAPE '!')
    ORDER BY e.apellido_paterno,e.apellido_materno,e.nombre,m.id LIMIT 50
  `, [year, needle, needle]);
  res.json(includeYears ? { years, year, rows } : { rows });
}

type PaymentResult = RowDataPacket & { id_pago: number; recibo_generado: string };
async function write(conn: PoolConnection, req: NextApiRequest, res: NextApiResponse, admin: number) {
  const v = treasuryAction.parse(req.body);
  if (v.action === 'cobrar') {
    // The stored procedure owns its transaction and locks the fee before validating the balance.
    const [result] = await conn.execute<ProcedureCallPacket<PaymentResult[]>>(
      'CALL sp_registrar_pago_estudiante(?,?,?,?,?)', [v.id, v.importe, v.metodo, admin, v.operacion || null]);
    res.status(201).json(result[0][0]);
    return;
  }
  await conn.query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
  await conn.beginTransaction();
  if (v.action === 'anular') {
    // Lock in the same order as the payment procedure: fee, then payment.
    const [payments] = await conn.execute<RowDataPacket[]>('SELECT id_cuota FROM pagos_estudiantes WHERE id=?', [v.id]);
    if (!payments[0]) throw new TreasuryError(404, 'Recibo no encontrado.');
    await conn.execute('SELECT id FROM cuotas_estudiante WHERE id=? FOR UPDATE', [payments[0].id_cuota]);
    const [rows] = await conn.execute<RowDataPacket[]>('SELECT anulado FROM pagos_estudiantes WHERE id=? FOR UPDATE', [v.id]);
    if (!rows[0] || rows[0].anulado) throw new TreasuryError(409, 'El pago ya fue anulado.');
    await conn.execute('UPDATE pagos_estudiantes SET anulado=1,motivo_anulacion=? WHERE id=?', [v.motivo, v.id]);
    await conn.execute(`UPDATE auditoria_financiera SET id_usuario=? WHERE id=(
      SELECT id FROM (SELECT id FROM auditoria_financiera
        WHERE tabla_afectada='pagos_estudiantes' AND id_registro=? AND accion='UPDATE' ORDER BY id DESC LIMIT 1) reciente
    )`, [admin, v.id]);
  } else {
    const [rows] = await conn.execute<RowDataPacket[]>(`
      SELECT estado,descuento, CAST(monto_original*100 AS SIGNED) AS original,
        CAST(recargo_mora*100 AS SIGNED) AS recargo,
        ${effectiveDue}<DATE(UTC_TIMESTAMP() - INTERVAL 5 HOUR) AS vencida
      FROM cuotas_estudiante c WHERE id=? FOR UPDATE
    `, [v.id]);
    const fee = rows[0];
    if (!fee) throw new TreasuryError(404, 'Cuota no encontrada.');
    if (fee.estado === 'anulado') throw new TreasuryError(409, 'No se puede ajustar una cuota anulada.');
    const [totals] = await conn.execute<RowDataPacket[]>(
      'SELECT CAST(COALESCE(SUM(monto_pagado),0)*100 AS SIGNED) AS abonado FROM pagos_estudiantes WHERE id_cuota=? AND anulado=0', [v.id]);
    const discount = Math.round(Number(v.importe) * 100);
    const paid = Number(totals[0].abonado);
    const final = Number(fee.original) - discount + Number(fee.recargo);
    if (discount > Number(fee.original) || final < paid) throw new TreasuryError(409, 'El descuento supera el importe original o dejaría un saldo menor a lo ya cobrado.');
    if (discount !== Math.round(Number(fee.descuento) * 100)) {
      const state = final === paid ? 'pagado' : paid > 0 ? 'pagado_parcial' : 'pendiente';
      await conn.execute('UPDATE cuotas_estudiante SET descuento=?,estado=?,es_vencida=? WHERE id=?',
        [v.importe, state, state !== 'pagado' ? fee.vencida : 0, v.id]);
      await conn.execute(`UPDATE historial_cuotas SET motivo=?,id_usuario=? WHERE id=(
        SELECT id FROM (SELECT id FROM historial_cuotas WHERE id_cuota=? AND campo_modificado='descuento' ORDER BY id DESC LIMIT 1) reciente
      )`, [v.motivo, admin, v.id]);
    }
  }
  await conn.commit();
  res.json({ ok: true });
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
    if (req.method === 'GET') await read(conn, req, res);
    else await write(conn, req, res, admin.id);
  } catch (e) {
    await conn?.rollback().catch(() => undefined);
    if (e instanceof TreasuryError) res.status(e.status).json({ error: e.message });
    else if (e instanceof ZodError) res.status(400).json({ error: e.issues[0]?.message ?? 'Datos inválidos.' });
    else if (e && typeof e === 'object' && 'sqlState' in e && e.sqlState === '45000') {
      res.status(409).json({ error: 'La cuota ya no admite ese importe. Revise el saldo y el estado actual.' });
    } else {
      console.error('Error en cobranzas:', e instanceof Error ? e.name : 'operación fallida');
      res.status(500).json({ error: 'No se pudo completar la operación de tesorería.' });
    }
  } finally { conn?.release(); }
}
