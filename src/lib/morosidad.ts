import type { PoolConnection, RowDataPacket } from 'mysql2/promise';
import { z } from 'zod';

// The legacy generator can set a pension due before its teaching month ends.
export const effectiveDue = `CASE WHEN c.tipo_cuota='pension' AND c.mes IS NOT NULL
  THEN GREATEST(c.fecha_vencimiento,LAST_DAY(CONCAT(c.anio,'-',LPAD(c.mes,2,'0'),'-01')))
  ELSE c.fecha_vencimiento END`;
const eligible = `m.estado='activo' AND e.deleted_at IS NULL AND g.nivel IN ('primaria','secundaria')`;
const joins = `FROM cuotas_estudiante c JOIN matriculas m ON m.id=c.id_matricula
  JOIN estudiantes e ON e.id=m.id_estudiante JOIN grados_secciones g ON g.id=m.id_grado_seccion`;
const asOf = "DATE(UTC_TIMESTAMP() - INTERVAL 5 HOUR)";
const rateString = z.string().regex(/^\d{1,3}(\.\d{1,2})?$/);
const policySchema = z.object({
  year: z.string().regex(/^\d{4}$/),
  from: z.string().date(), until: z.string().date(), cap: rateString,
});

function configuredPolicy(year: number, today: string) {
  const parsed = policySchema.safeParse({
    year: process.env.MORA_AUTO_ANIO, from: process.env.MORA_AUTO_DESDE,
    until: process.env.MORA_AUTO_HASTA, cap: process.env.MORA_AUTO_TOPE_ANUAL,
  });
  if (!parsed.success || Number(parsed.data.year) !== year ||
      today < parsed.data.from || today > parsed.data.until || Number(parsed.data.cap) <= 0) return null;
  return parsed.data;
}

export async function listMorosidad(conn: PoolConnection, year: number, q: string) {
  const needle = '%' + q.replace(/[!%_]/g, '!$&') + '%';
  const [rows] = await conn.execute<RowDataPacket[]>(`
    SELECT c.id,m.id AS matricula, CONCAT_WS(' ',e.apellido_paterno,e.apellido_materno,e.nombre) AS nombre,
      e.dni,c.tipo_cuota,c.mes,c.anio,c.recargo_mora, c.monto_final-COALESCE(p.abonado,0) AS saldo,
      DATE_FORMAT(${effectiveDue},'%Y-%m-%d') AS vencimiento,
      DATEDIFF(${asOf},${effectiveDue}) AS dias
    ${joins}
    LEFT JOIN (
      SELECT p.id_cuota,SUM(p.monto_pagado) AS abonado
      FROM pagos_estudiantes p JOIN cuotas_estudiante q ON q.id=p.id_cuota
      WHERE p.anulado=0 AND q.anio=? GROUP BY p.id_cuota
    ) p ON p.id_cuota=c.id
    WHERE c.anio=? AND ${eligible} AND c.estado IN ('pendiente','pagado_parcial')
      AND ${effectiveDue}<${asOf} AND c.monto_final>COALESCE(p.abonado,0)
      AND (e.dni LIKE ? ESCAPE '!' OR CONCAT_WS(' ',e.nombre,e.apellido_paterno,e.apellido_materno) LIKE ? ESCAPE '!')
    ORDER BY dias DESC,nombre,c.id
  `, [year, year, needle, needle]);
  return rows;
}

export async function processMorosidad(conn: PoolConnection, year: number, actor: number | null) {
  const [clock] = await conn.query<RowDataPacket[]>(`SELECT DATE_FORMAT(${asOf},'%Y-%m-%d') AS hoy`);
  const today: string = clock[0].hoy;
  const policy = configuredPolicy(year, today);
  const [ids] = await conn.execute<RowDataPacket[]>(`
    SELECT c.id ${joins} WHERE c.anio=? AND ${eligible} AND c.estado IN ('pendiente','pagado_parcial')
      AND (${effectiveDue}<? OR c.es_vencida=1)
    ORDER BY c.id
  `, [year, today]);
  let marcadas = 0;
  let recargos = 0;
  let totalCentimos = 0;
  for (const { id } of ids) {
    await conn.query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED');
    await conn.beginTransaction();
    try {
      const [rows] = await conn.execute<RowDataPacket[]>(`
        SELECT c.estado,c.tipo_cuota,c.es_vencida, c.mes,c.recargo_mora,
          CAST((c.monto_original-c.descuento)*100 AS SIGNED) AS principal,
          DATE_FORMAT(${effectiveDue},'%Y-%m-%d') AS vence,
          DATE_FORMAT(DATE_ADD(${effectiveDue},INTERVAL a.dias_mora DAY),'%Y-%m-%d') AS gracia,
          a.activo AS anio_activo,a.porcentaje_mora
        ${joins} JOIN anio_escolar_config a ON a.anio=c.anio
        WHERE c.id=? AND ${eligible} AND c.estado IN ('pendiente','pagado_parcial')
        FOR UPDATE OF c
      `, [id]);
      if (!rows[0]) { await conn.commit(); continue; }
      const fee = rows[0];
      const [totals] = await conn.execute<RowDataPacket[]>(`
        SELECT CAST(COALESCE(SUM(monto_pagado),0)*100 AS SIGNED) AS abonado
        FROM pagos_estudiantes WHERE id_cuota=? AND anulado=0
      `, [id]);
      // Subtract all valid payments from principal; interest never earns interest.
      const principal = Math.max(0, Number(fee.principal) - Number(totals[0].abonado));
      const late = (Number(fee.principal) + Math.round(Number(fee.recargo_mora) * 100) > Number(totals[0].abonado)) && fee.vence < today;
      let increment = 0;
      const rate = Number(fee.porcentaje_mora);
      if (late && policy && fee.anio_activo && fee.tipo_cuota === 'pension' && fee.mes !== null &&
          principal > 0 && rate > 0 && rate <= Number(policy.cap)) {
        const [history] = await conn.execute<RowDataPacket[]>(`
          SELECT motivo FROM historial_cuotas WHERE id_cuota=? AND campo_modificado='recargo_mora'
          ORDER BY id DESC LIMIT 1
        `, [id]);
        const checkpoint = /^MORA_AUTO hasta (\d{4}-\d{2}-\d{2})(?:;|$)/.exec(history[0]?.motivo ?? '')?.[1];
        // Do not compound or take ownership of a preexisting manual charge.
        if (checkpoint || Number(fee.recargo_mora) === 0) {
          const start = [fee.gracia, policy.from, checkpoint ?? ''].sort().at(-1)!;
          const days = Math.max(0, Math.round((Date.parse(today) - Date.parse(start)) / 86400000));
          const basisPoints = Math.round(rate * 100);
          increment = Math.min(
            Math.floor(principal * basisPoints * days / 3650000),
            99999999 - Number(fee.principal) - Math.round(Number(fee.recargo_mora) * 100),
          );
          increment = Math.max(0, increment);
        }
      }
      if (increment || +late !== fee.es_vencida) {
        await conn.execute('UPDATE cuotas_estudiante SET es_vencida=?,recargo_mora=recargo_mora+? WHERE id=?',
          [+late, (increment / 100).toFixed(2), id]);
      }
      if (increment) {
        await conn.execute(`UPDATE historial_cuotas SET motivo=?,id_usuario=? WHERE id=(
          SELECT id FROM (SELECT id FROM historial_cuotas WHERE id_cuota=? AND campo_modificado='recargo_mora'
            ORDER BY id DESC LIMIT 1) ultimo
        )`, [`MORA_AUTO hasta ${today}; tasa anual ${rate}%; saldo base S/ ${(principal / 100).toFixed(2)}`, actor, id]);
      }
      await conn.commit();
      if (late && !fee.es_vencida) marcadas++;
      if (increment) { recargos++; totalCentimos += increment; }
    } catch (error) { await conn.rollback(); throw error; }
  }
  return { marcadas, recargos, totalCentimos, politicaHabilitada: !!policy, fecha: today };
}
