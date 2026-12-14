import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { setTimeout } from 'node:timers/promises';
import type { NextApiRequest, NextApiResponse } from 'next';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';

const name = 'seruna-tesoreria-test-' + randomBytes(6).toString('hex');
const password = randomBytes(18).toString('hex');
const root = ['-uroot', '-p' + password];
const docker = (args: string[], input?: Buffer) => execFileSync('docker', args, {
  input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'],
}).trim();

async function main() {
  docker(['run', '-d', '--rm', '--name', name, '-p', '127.0.0.1::3306',
    '-e', 'MYSQL_ROOT_PASSWORD=' + password, '-e', 'MYSQL_ROOT_HOST=%', 'mysql:8.0']);
  try {
    let version = '';
    for (let i = 0; i < 90 && !version; i++) {
      try { version = docker(['exec', name, 'mysql', '--protocol=tcp', ...root, '-Nse', 'SELECT VERSION()']); }
      catch { await setTimeout(1000); }
    }
    assert.match(version, /^8\.0\./);
    console.log('MySQL ' + version);
    docker(['exec', '-i', name, 'mysql', '--default-character-set=utf8mb4', ...root],
      readFileSync('database/seruna_db_v3.2_completa.sql'));
    Object.assign(process.env, {
      DB_HOST: '127.0.0.1', DB_PORT: docker(['port', name, '3306/tcp']).split(':').at(-1),
      DB_USER: 'root', DB_PASSWORD: password, DB_NAME: 'seruna_db', AUTH_SECRET: randomBytes(32).toString('hex'),
    });
    const { default: pool } = await import('../src/lib/db');
    try {
      const { default: handler } = await import('../pages/api/cobranzas');
      const { createSessionToken } = await import('../src/lib/session');
      const [admins] = await pool.query<RowDataPacket[]>("SELECT id FROM usuarios WHERE rol='admin'");
      const adminId = admins[0].id;
      const admin = createSessionToken(adminId);
      const [user] = await pool.execute<ResultSetHeader>(`
        INSERT INTO usuarios (nombre,apellidos,email,password_hash,rol)
        VALUES ('Caja','Ficticio','caja@example.test','unused','estudiante')
      `);
      const [profile] = await pool.execute<ResultSetHeader>(`
        INSERT INTO estudiantes (id_usuario,dni,nombre,apellido_paterno,apellido_materno,fecha_nacimiento)
        VALUES (?,'TEST-FIN','Caja','Ficticio','Prueba','2014-05-03')
      `, [user.insertId]);
      const [sections] = await pool.query<RowDataPacket[]>("SELECT id FROM grados_secciones WHERE nivel='primaria' AND activo=1 LIMIT 1");
      const [enrollment] = await pool.execute<ResultSetHeader>(`
        INSERT INTO matriculas (id_estudiante,id_grado_seccion,anio,tipo_ingreso,fecha_matricula,mes_inicio_cobro)
        VALUES (?, ?, 2026, 'nuevo', '2026-03-10', 3)
      `, [profile.insertId, sections[0].id]);
      const id = enrollment.insertId;
      await pool.execute('CALL sp_generar_cuotas_matricula(?,2026)', [id]);
      async function call(method: string, query = {}, body?: object, token = admin) {
        let code = 200;
        let data: unknown;
        const headers: Record<string, string> = {};
        const res = {
          setHeader(name: string, value: string) { headers[name] = value; },
          status(status: number) { code = status; return this; },
          json(value: unknown) { data = value; return this; },
          send(value: unknown) { data = value; return this; },
        };
        await handler({ method, query, body, cookies: { auth_token: token } } as unknown as NextApiRequest, res as unknown as NextApiResponse);
        return { code, data, headers };
      }
      assert.equal((await call('GET', {}, undefined, '')).code, 401);
      assert.equal((await call('GET', {}, undefined, createSessionToken(user.insertId))).code, 403);
      const found = await call('GET', { anio: '2026', q: 'TEST-FIN' });
      assert.equal(found.code, 200);
      assert.equal((found.data as { rows: { id: number }[] }).rows[0].id, id);
      for (const params of [{ vista: 'lista', q: 'TEST-FIN' }, { vista: 'lista', anio: '2026', q: 'TEST-FIN' }]) {
        const directory = await call('GET', params);
        assert.equal(directory.code, 200);
        const data = directory.data as { year: number; years: { anio: number }[]; rows: { id: number }[] };
        assert.equal(data.year, 2026);
        assert(data.years.some(year => year.anio === 2026));
        assert.equal(data.rows[0].id, id);
      }

      type Statement = import('../src/lib/treasury').TreasuryStatement;
      async function statement() {
        const r = await call('GET', { matricula: id });
        assert.equal(r.code, 200, JSON.stringify(r));
        return r.data as Statement;
      }
      const first = await statement();
      const tuition = first.cuotas.find((fee) => fee.tipo_cuota === 'matricula')!;
      const monthly = first.cuotas.find((fee) => fee.tipo_cuota === 'pension')!;
      assert(tuition && monthly);
      const charge = (fee: number, importe: string) => call('POST', {}, { action: 'cobrar', id: fee, importe, metodo: 'yape', operacion: 'TEST-OP' });
      const a = await charge(tuition.id, '10.25');
      assert.equal(a.code, 201, JSON.stringify(a));
      const payment = a.data as { id_pago: number; recibo_generado: string };
      assert.match(payment.recibo_generado, /^REC-\d{4}-\d{7}$/);
      const partial = (await statement()).cuotas.find((fee) => fee.id === tuition.id)!;
      assert.equal(partial.estado, 'pagado_parcial');
      assert.equal(Number(partial.saldo), Number(tuition.monto_final) - 10.25);
      assert.equal((await charge(tuition.id, '999999.99')).code, 409);
      assert.equal((await charge(tuition.id, '0.001')).code, 400);
      const pdf = await call('GET', { recibo: payment.id_pago });
      assert.equal(pdf.headers['Content-Type'], 'application/pdf');
      assert(Buffer.isBuffer(pdf.data) && pdf.data.subarray(0, 5).toString() === '%PDF-');
      assert(pdf.data.includes(Buffer.from(payment.recibo_generado)));
      assert(pdf.data.includes(Buffer.from('No es un comprobante tributario.')));

      const discount = (importe: string) => call('POST', {}, { action: 'descuento', id: tuition.id, importe, motivo: 'Beneficio ficticio' });
      assert.equal((await discount(tuition.monto_original)).code, 409);
      const applied = await discount('5.00');
      assert.equal(applied.code, 200, JSON.stringify(applied));
      const [history] = await pool.execute<RowDataPacket[]>(
        "SELECT motivo,id_usuario FROM historial_cuotas WHERE id_cuota=? AND campo_modificado='descuento'", [tuition.id]);
      assert.equal(history[0].motivo, 'Beneficio ficticio');
      assert.equal(history[0].id_usuario, adminId);
      const changed = (await statement()).cuotas.find((fee) => fee.id === tuition.id)!;
      assert.equal(Number(changed.saldo), Number(partial.saldo) - 5);
      const paid = await charge(tuition.id, changed.saldo);
      assert.equal(paid.code, 201, JSON.stringify(paid));
      assert.equal((await statement()).cuotas.find((fee) => fee.id === tuition.id)?.estado, 'pagado');
      const annul = () => call('POST', {}, { action: 'anular', id: payment.id_pago, motivo: 'Operación ficticia duplicada' });
      const cancelled = await annul();
      assert.equal(cancelled.code, 200, JSON.stringify(cancelled));
      assert.equal((await annul()).code, 409);
      const restated = await statement();
      assert.equal(Number(restated.cuotas.find((fee) => fee.id === tuition.id)?.saldo), 10.25);
      assert.equal(restated.pagos.find((p) => p.id === payment.id_pago)?.anulado, 1);
      const voidPdf = await call('GET', { recibo: payment.id_pago });
      assert(Buffer.isBuffer(voidPdf.data) && voidPdf.data.includes(Buffer.from('ANULADO')));
      const [audit] = await pool.execute<RowDataPacket[]>(
        "SELECT id_usuario FROM auditoria_financiera WHERE tabla_afectada='pagos_estudiantes' AND id_registro=?", [payment.id_pago]);
      assert.equal(audit[0].id_usuario, adminId);
      const simultaneous = await Promise.all([charge(monthly.id, monthly.saldo), charge(monthly.id, monthly.saldo)]);
      assert.deepEqual(simultaneous.map((r) => r.code).sort(), [201, 409]);
      const last = await statement();
      assert.equal(last.cuotas.find((fee) => fee.id === monthly.id)?.estado, 'pagado');
      assert.equal(new Set(last.pagos.map((p) => p.recibo_numero)).size, last.pagos.length);
      console.log('OK: permisos, búsqueda, matrícula, pensión, abonos, descuentos, auditoría, anulación, concurrencia y recibos PDF.');

      const { listMorosidad, processMorosidad } = await import('../src/lib/morosidad');
      const april = last.cuotas.find((fee) => fee.mes === 4)!;
      const may = last.cuotas.find((fee) => fee.mes === 5)!;
      assert(april && may);
      assert.equal((await charge(april.id, '10.00')).code, 201);
      const conn = await pool.getConnection();
      try {
        const policyKeys = ['MORA_AUTO_ANIO', 'MORA_AUTO_DESDE', 'MORA_AUTO_HASTA', 'MORA_AUTO_TOPE_ANUAL'];
        policyKeys.forEach((key) => delete process.env[key]);
        await conn.query("SET timestamp=UNIX_TIMESTAMP('2026-05-04 15:00:00')");
        await conn.execute('UPDATE anio_escolar_config SET dias_mora=5,porcentaje_mora=10.00 WHERE anio=2026');
        await conn.execute('UPDATE cuotas_estudiante SET es_vencida=1 WHERE id=?', [may.id]);
        const withoutPolicy = await processMorosidad(conn, 2026, adminId);
        assert.equal(withoutPolicy.politicaHabilitada, false);
        assert.equal(withoutPolicy.recargos, 0);
        const [corrected] = await conn.execute<RowDataPacket[]>('SELECT es_vencida FROM cuotas_estudiante WHERE id=?', [may.id]);
        assert.equal(corrected[0].es_vencida, 0);
        const listed = await listMorosidad(conn, 2026, 'TEST-FIN');
        assert(listed.some((fee) => fee.id === april.id && fee.vencimiento === '2026-04-30'));
        assert(!listed.some((fee) => fee.id === may.id || fee.id === monthly.id));
        Object.assign(process.env, {
          MORA_AUTO_ANIO: '2026', MORA_AUTO_DESDE: '2026-04-01', MORA_AUTO_HASTA: '2026-12-31', MORA_AUTO_TOPE_ANUAL: '10.00',
        });
        assert.equal((await processMorosidad(conn, 2026, adminId)).recargos, 0, 'Periodo de gracia');
        await conn.query("SET timestamp=UNIX_TIMESTAMP('2026-05-10 15:00:00')");
        process.env.MORA_AUTO_TOPE_ANUAL = '9.00';
        assert.equal((await processMorosidad(conn, 2026, adminId)).recargos, 0, 'Tasa por encima del tope');
        process.env.MORA_AUTO_TOPE_ANUAL = '10.00';
        const firstMora = await processMorosidad(conn, 2026, adminId);
        const principal = Math.round((Number(april.monto_final) - 10) * 100);
        assert.equal(firstMora.recargos, 1);
        assert.equal(firstMora.totalCentimos, Math.floor(principal * 1000 * 5 / 3650000));
        assert.equal((await processMorosidad(conn, 2026, adminId)).recargos, 0, 'No duplicar en el mismo día');
        await conn.query("SET timestamp=UNIX_TIMESTAMP('2026-05-13 15:00:00')");
        const nextMora = await processMorosidad(conn, 2026, null);
        assert.equal(nextMora.totalCentimos, Math.floor(principal * 1000 * 3 / 3650000));
        const [moraHistory] = await conn.execute<RowDataPacket[]>(
          "SELECT motivo,id_usuario FROM historial_cuotas WHERE id_cuota=? AND campo_modificado='recargo_mora' ORDER BY id", [april.id]);
        assert.equal(moraHistory.length, 2);
        assert.match(moraHistory[0].motivo, /^MORA_AUTO hasta 2026-05-10/);
        assert.equal(moraHistory[0].id_usuario, adminId);
        assert.equal(moraHistory[1].id_usuario, null);
        const [stillPartial] = await conn.execute<RowDataPacket[]>('SELECT estado,recargo_mora FROM cuotas_estudiante WHERE id=?', [april.id]);
        assert.equal(stillPartial[0].estado, 'pagado_parcial');
        assert.equal(Number(stillPartial[0].recargo_mora), (firstMora.totalCentimos + nextMora.totalCentimos) / 100);
        console.log('OK: morosidad, fin de mes, gracia, opt-in, tope, saldo parcial, cálculo sin capitalizar y reejecución.');
      } finally {
        await conn.query('SET timestamp=0');
        conn.release();
      }
    } finally { await pool.end(); }
  } finally { docker(['stop', name]); }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
