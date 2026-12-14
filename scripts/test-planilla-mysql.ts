import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { setTimeout } from 'node:timers/promises';
import type { NextApiRequest, NextApiResponse } from 'next';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { PayrollData } from '../src/lib/teacher-payroll';

const name = 'seruna-planilla-test-' + randomBytes(6).toString('hex');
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
      const { default: handler } = await import('../pages/api/planilla-docente');
      const { createSessionToken } = await import('../src/lib/session');
      const [admins] = await pool.query<RowDataPacket[]>("SELECT id FROM usuarios WHERE rol='admin'");
      const adminId = admins[0].id as number;
      const admin = createSessionToken(adminId);
      async function teacher(n: number) {
        const [user] = await pool.execute<ResultSetHeader>(`
          INSERT INTO usuarios (nombre,apellidos,email,password_hash,rol)
          VALUES ('Docente','Ficticio',?,'unused','docente')
        `, [`planilla-${n}@example.test`]);
        const [profile] = await pool.execute<ResultSetHeader>(`
          INSERT INTO profesores (id_usuario,dni,nombre,apellido_paterno,apellido_materno)
          VALUES (?,?,'Docente','Ficticio','Prueba')
        `, [user.insertId, 'PLANILLA-' + n]);
        return { id: profile.insertId, user: user.insertId };
      }
      const [fixedTeacher, hourlyTeacher, legacyTeacher] = [await teacher(1), await teacher(2), await teacher(3)];
      const [legacyContract] = await pool.execute<ResultSetHeader>(`
        INSERT INTO contratos_docentes (id_profesor,anio,tipo_contrato,tarifa_hora,fecha_inicio)
        VALUES (?,2026,'por_horas',25,'2026-03-01')
      `, [legacyTeacher.id]);
      await pool.execute(`
        INSERT INTO horas_docentes (id_contrato,mes,anio,horas_trabajadas,estado) VALUES
        (?,6,2026,3,'aprobado'),(?,7,2026,4,'aprobado')
      `, [legacyContract.insertId, legacyContract.insertId]);
      await pool.execute(`
        INSERT INTO pagos_docentes (id_profesor,id_contrato,mes,anio,monto_base,fecha_pago,id_usuario_reg)
        VALUES (?,?,7,2026,100,'2026-07-31',?)
      `, [legacyTeacher.id, legacyContract.insertId, adminId]);
      docker(['exec', '-i', name, 'mysql', '--default-character-set=utf8mb4', ...root, 'seruna_db'],
        readFileSync('database/migrations/005_planilla_docente_por_tramos.sql'));
      async function call(method: string, query = {}, body?: object, token = admin) {
        let code = 200;
        let data: unknown;
        const res = {
          setHeader() {},
          status(status: number) { code = status; return this; },
          json(value: unknown) { data = value; return this; },
        };
        await handler({ method, query, body, cookies: { auth_token: token } } as unknown as NextApiRequest, res as unknown as NextApiResponse);
        return { code, data };
      }
      const post = (body: object) => call('POST', {}, body);
      assert.equal((await call('GET', {}, undefined, '')).code, 401);
      assert.equal((await call('GET', {}, undefined, createSessionToken(hourlyTeacher.user))).code, 403);
      const fixedData = { action: 'contrato', id_profesor: fixedTeacher.id, anio: 2026, tipo: 'sueldo_fijo',
        importe: '2000.50', fecha_inicio: '2026-03-15', fecha_fin: '2026-12-31' };
      const fixed = await post(fixedData);
      assert.equal(fixed.code, 201, JSON.stringify(fixed));
      assert.equal((await post(fixedData)).code, 409);
      const fixedId = (fixed.data as { id: number }).id;
      assert.equal((await post({ ...fixedData, id: fixedId, observaciones: 'Contrato revisado' })).code, 200);
      const hourlyData = { ...fixedData, id_profesor: hourlyTeacher.id, tipo: 'por_horas',
        importe: '28.37', horas_max_mes: '40.0', fecha_inicio: '2026-03-01' };
      const hourly = await post(hourlyData);
      assert.equal(hourly.code, 201, JSON.stringify(hourly));
      const hourlyId = (hourly.data as { id: number }).id;
      const payment = { action: 'pagar', id: fixedId, mes: 3, fecha_pago: '2026-04-03', metodo_pago: 'transferencia',
        descuentos: '100.25', bonificaciones: '25.00', numero_operacion: 'FIX-001' };
      assert.equal((await post(payment)).code, 400, 'Debe confirmar el mes parcial');
      assert.equal((await post({ ...payment, mes: 2, confirmar_mes_parcial: true })).code, 409);
      assert.equal((await post({ ...payment, descuentos: '999999.00', confirmar_mes_parcial: true })).code, 400);
      const attempts = await Promise.all([1, 2].map(() => post({ ...payment, confirmar_mes_parcial: true })));
      assert.deepEqual(attempts.map((r) => r.code).sort(), [201, 409]);
      const hourlyPayment = { ...payment, id: hourlyId, descuentos: '10.00', bonificaciones: '2.50', numero_operacion: 'HOR-001' };
      assert.equal((await post(hourlyPayment)).code, 409);
      const record = { action: 'horas', id: hourlyId, mes: 3, horas: '12.5', enviar: true, desde: '2026-03-01', hasta: '2026-03-07' };
      assert.equal((await post({ ...record, id: fixedId, mes: 4 })).code, 409);
      assert.equal((await post({ ...record, horas: '40.1' })).code, 400);
      assert.equal((await post({ ...record, hasta: '2026-04-01' })).code, 400);
      const draft = await post({ ...record, enviar: false });
      assert.equal(draft.code, 201, JSON.stringify(draft));
      const firstBatch = (draft.data as { id: number }).id;
      const review = { action: 'revisar', id: hourlyId, id_horas: firstBatch, mes: 3, aprobar: true };
      assert.equal((await post(review)).code, 409);
      assert.equal((await post({ ...record, id_horas: firstBatch })).code, 200);
      assert.equal((await post({ ...review, aprobar: false })).code, 400);
      assert.equal((await post({ ...review, aprobar: false, observacion: 'Corregir registro ficticio' })).code, 200);
      assert.equal((await post({ ...record, id_horas: firstBatch, horas: '7.5' })).code, 200);
      assert.equal((await post(review)).code, 200);
      assert.equal((await post(record)).code, 409);
      assert.equal((await post({ ...hourlyData, id: hourlyId, importe: '100.00' })).code, 409);
      assert.equal((await post({ ...hourlyPayment, id_horas: firstBatch, fecha_pago: '2026-03-06' })).code, 400);
      assert.equal((await post({ ...hourlyPayment, id_horas: firstBatch, mes: 4 })).code, 404);
      const paid = await Promise.all([1, 2].map(() => post({ ...hourlyPayment, id_horas: firstBatch })));
      assert.deepEqual(paid.map(result => result.code).sort(), [201, 409], JSON.stringify(paid));
      assert.equal((await post({ ...record, desde: '2026-03-07', hasta: '2026-03-08' })).code, 409, 'No se repiten fechas ya liquidadas');
      assert.equal((await post({ ...record, desde: '2026-03-08', hasta: '2026-03-14', horas: '32.6' })).code, 400, 'Tope de horas acumuladas');
      const second = await post({ ...record, desde: '2026-03-08', hasta: '2026-03-14', horas: '12.5' });
      assert.equal(second.code, 201, JSON.stringify(second));
      const secondBatch = (second.data as { id: number }).id;
      assert.equal((await post({ ...hourlyPayment, id_horas: secondBatch })).code, 409, 'No se paga un tramo sin aprobar');
      assert.equal((await post({ ...review, id_horas: secondBatch })).code, 200);
      const secondPayment = await post({ ...hourlyPayment, id_horas: secondBatch, fecha_pago: '2026-03-14',
        descuentos: '0.00', bonificaciones: '0.00', numero_operacion: 'HOR-002' });
      assert.equal(secondPayment.code, 201, JSON.stringify(secondPayment));
      const [approval] = await pool.execute<RowDataPacket[]>('SELECT id_aprobador,fecha_aprobacion FROM horas_docentes WHERE id=?', [firstBatch]);
      assert.equal(approval[0].id_aprobador, adminId);
      assert(approval[0].fecha_aprobacion);
      const march = await call('GET', { anio: '2026', mes: '3' });
      assert.equal(march.code, 200);
      const selected = (march.data as PayrollData).contracts;
      const fixedRow = selected.find((r) => r.id === fixedId)!;
      const hourlyRow = selected.find((r) => r.id === hourlyId)!;
      assert.equal(fixedRow.monto_neto, '1925.25');
      assert.equal(hourlyRow.tramos.length, 2);
      assert.equal(hourlyRow.pagos.length, 2);
      const firstPayment = hourlyRow.pagos.find(payment => payment.id_horas === firstBatch)!;
      assert.equal(firstPayment.base, '212.78');
      assert.equal(firstPayment.neto, '205.28');
      assert.equal(firstPayment.referencia, 'HOR-001');
      assert.equal(hourlyRow.pagos.find(payment => payment.id_horas === secondBatch)?.neto, '354.63');
      const april = await call('GET', { anio: '2026', mes: '4' });
      assert((april.data as PayrollData).contracts.every((r) => r.id_pago === null));
      const [payments] = await pool.query<RowDataPacket[]>('SELECT id_usuario_reg FROM pagos_docentes');
      assert.equal(payments.length, 4);
      assert(payments.every((p) => p.id_usuario_reg === adminId));
      const july = await call('GET', { anio: '2026', mes: '7' });
      const legacy = (july.data as PayrollData).contracts.find(row => row.id === legacyContract.insertId)!;
      assert.equal(legacy.tramos[0].desde, null);
      assert.equal(legacy.tramos[0].id_pago, legacy.pagos[0].id);
      assert.equal(legacy.pagos[0].neto, '100.00');
      assert.equal((await post({ ...record, id: legacyContract.insertId, mes: 6, desde: '2026-06-01', hasta: '2026-06-03' })).code, 409);
      assert.equal((await post({ ...hourlyPayment, id: legacyContract.insertId, mes: 6, fecha_pago: '2026-06-30' })).code, 201);
      console.log('OK: sueldo mensual, tramos, dos pagos, cruce de fechas, tope, duplicado concurrente y legado.');
    } finally { await pool.end(); }
  } finally { docker(['stop', name]); }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
