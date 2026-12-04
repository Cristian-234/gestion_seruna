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
      const [fixedTeacher, hourlyTeacher] = [await teacher(1), await teacher(2)];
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
      const record = { action: 'horas', id: hourlyId, mes: 3, horas: '12.5', enviar: true };
      assert.equal((await post({ ...record, id: fixedId, mes: 4 })).code, 409);
      assert.equal((await post({ ...record, horas: '40.1' })).code, 400);
      assert.equal((await post({ ...record, enviar: false })).code, 201);
      const review = { action: 'revisar', id: hourlyId, mes: 3, aprobar: true };
      assert.equal((await post(review)).code, 409);
      assert.equal((await post(record)).code, 200);
      assert.equal((await post({ ...review, aprobar: false })).code, 400);
      assert.equal((await post({ ...review, aprobar: false, observacion: 'Corregir registro ficticio' })).code, 200);
      assert.equal((await post({ ...record, horas: '7.5' })).code, 200);
      assert.equal((await post(review)).code, 200);
      assert.equal((await post(record)).code, 409);
      assert.equal((await post({ ...hourlyData, id: hourlyId, importe: '100.00' })).code, 409);
      const paid = await post(hourlyPayment);
      assert.equal(paid.code, 201, JSON.stringify(paid));
      const [approval] = await pool.query<RowDataPacket[]>('SELECT id_aprobador,fecha_aprobacion FROM horas_docentes');
      assert.equal(approval[0].id_aprobador, adminId);
      assert(approval[0].fecha_aprobacion);
      const march = await call('GET', { anio: '2026', mes: '3' });
      assert.equal(march.code, 200);
      const selected = (march.data as PayrollData).contracts;
      const fixedRow = selected.find((r) => r.id === fixedId)!;
      const hourlyRow = selected.find((r) => r.id === hourlyId)!;
      assert.equal(fixedRow.monto_neto, '1925.25');
      assert.equal(hourlyRow.horas_trabajadas, '7.5');
      assert.equal(hourlyRow.monto_base, '212.78');
      assert.equal(hourlyRow.monto_neto, '205.28');
      assert.equal(hourlyRow.numero_operacion, 'HOR-001');
      const april = await call('GET', { anio: '2026', mes: '4' });
      assert((april.data as PayrollData).contracts.every((r) => r.id_pago === null));
      const [payments] = await pool.query<RowDataPacket[]>('SELECT id_usuario_reg FROM pagos_docentes');
      assert.equal(payments.length, 2);
      assert(payments.every((p) => p.id_usuario_reg === adminId));
      console.log('OK: permisos, contratos, tope mensual, rechazo y aprobación, cálculos, mes parcial, histórico y pago duplicado concurrente.');
    } finally { await pool.end(); }
  } finally { docker(['stop', name]); }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
