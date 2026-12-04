import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { setTimeout } from 'node:timers/promises';
import type { NextApiRequest, NextApiResponse } from 'next';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';

const name = 'seruna-matriculas-test-' + randomBytes(6).toString('hex');
const password = randomBytes(18).toString('hex');
const rootArgs = ['-uroot', '-p' + password];

function docker(args: string[], input?: Buffer) {
  return execFileSync('docker', args, { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] }).trim();
}

async function main() {
  let started = false;
  try {
    docker(['run', '-d', '--rm', '--name', name, '-p', '127.0.0.1::3306',
      '-e', 'MYSQL_ROOT_PASSWORD=' + password, '-e', 'MYSQL_ROOT_HOST=%', 'mysql:8.0']);
    started = true;
    let ready = false;
    for (let i = 0; i < 90 && !ready; i++) {
      try {
        docker(['exec', name, 'mysql', '--protocol=tcp', ...rootArgs, '-e', 'SELECT 1']);
        ready = true;
      } catch { await setTimeout(1000); }
    }
    assert(ready, 'MySQL no arrancó dentro del contenedor');
    const version = docker(['exec', name, 'mysql', ...rootArgs, '-Nse', 'SELECT VERSION()']);
    assert.match(version, /^8\.0\./);
    console.log('MySQL ' + version);
    docker(['exec', '-i', name, 'mysql', '--default-character-set=utf8mb4', ...rootArgs],
      readFileSync('database/seruna_db_v3.2_completa.sql'));
    Object.assign(process.env, {
      DB_HOST: '127.0.0.1', DB_USER: 'root', DB_PASSWORD: password, DB_NAME: 'seruna_db',
      DB_PORT: docker(['port', name, '3306/tcp']).split(':').at(-1),
      AUTH_SECRET: randomBytes(32).toString('hex'),
    });
    const { default: pool } = await import('../src/lib/db');
    try {
      const { default: handler } = await import('../pages/api/matriculas');
      const { createSessionToken } = await import('../src/lib/session');
      const [admins] = await pool.query<RowDataPacket[]>("SELECT id FROM usuarios WHERE rol='admin'");
      const admin = createSessionToken(admins[0].id);
      const [section] = await pool.execute<ResultSetHeader>(`
        INSERT INTO grados_secciones (nivel, grado, seccion, capacidad_max) VALUES
          ('primaria', 2, 'ZT', 1), ('secundaria', 2, 'ZT', 1)
      `);
      async function student(n: number) {
        const [user] = await pool.execute<ResultSetHeader>(`
          INSERT INTO usuarios (nombre, apellidos, email, password_hash, rol)
          VALUES ('Alumno', 'Ficticio', ?, 'unused', 'estudiante')
        `, [`fixture-${n}@example.test`]);
        const [profile] = await pool.execute<ResultSetHeader>(`
          INSERT INTO estudiantes (id_usuario, dni, nombre, apellido_paterno, apellido_materno, fecha_nacimiento)
          VALUES (?, ?, 'Alumno', 'Ficticio', 'Prueba', '2014-05-01')
        `, [user.insertId, 'TEST-' + n]);
        return { id: profile.insertId, token: createSessionToken(user.insertId) };
      }
      async function call(method: string, body?: object, token = admin, query = {}) {
        let status = 200;
        let response: Record<string, unknown> = {};
        const res = {
          setHeader() {},
          status(code: number) { status = code; return this; },
          json(data: Record<string, unknown>) { response = data; return this; },
        };
        await handler({ method, body, query, cookies: { auth_token: token } } as unknown as NextApiRequest, res as unknown as NextApiResponse);
        return { status, response };
      }
      const a = await student(1);
      const b = await student(2);
      const c = await student(3);
      const d = await student(4);
      const regular = { id_estudiante: a.id, id_grado_seccion: section.insertId, anio: 2026,
        tipo_ingreso: 'nuevo', fecha_matricula: '2026-03-10', cuota_ingreso_aplicada: true };
      assert.equal((await call('GET', undefined, '')).status, 401);
      assert.equal((await call('GET', undefined, a.token)).status, 403);
      const initial = await call('GET');
      assert.equal(initial.status, 200);
      assert.equal(initial.response.anio, 2026);
      const first = await call('POST', regular);
      assert.equal(first.status, 201, JSON.stringify(first));
      assert.equal((await call('POST', regular)).status, 409);
      const [regularFees] = await pool.execute<RowDataPacket[]>('SELECT tipo_cuota FROM cuotas_estudiante WHERE id_matricula=?', [first.response.id]);
      assert(regularFees.some((fee) => fee.tipo_cuota === 'cuota_ingreso'));
      assert.equal((await call('POST', { ...regular, id_estudiante: b.id })).status, 409);

      const transfer = { ...regular, id_estudiante: b.id, id_grado_seccion: section.insertId + 1,
        tipo_ingreso: 'traslado_entrada', fecha_matricula: '2026-07-15', colegio_origen: 'Colegio ficticio',
        bimestre_ingreso: 2, mes_inicio_cobro: 7, notas_bimestres_ant: 'Matemática: A' };
      assert.equal((await call('POST', { ...transfer, mes_inicio_cobro: 6 })).status, 400);
      const second = await call('POST', transfer);
      assert.equal(second.status, 201, JSON.stringify(second));
      const id = second.response.id;
      const [fees] = await pool.execute<RowDataPacket[]>('SELECT tipo_cuota, mes FROM cuotas_estudiante WHERE id_matricula=? ORDER BY mes', [id]);
      assert.deepEqual(fees.map((fee) => fee.tipo_cuota), ['matricula', ...Array(6).fill('pension')]);
      assert.deepEqual(fees.slice(1).map((fee) => fee.mes), [7, 8, 9, 10, 11, 12]);
      const [september] = await pool.execute<RowDataPacket[]>(
        "SELECT id FROM cuotas_estudiante WHERE id_matricula=? AND tipo_cuota='pension' AND mes=9", [id]);
      await pool.execute("CALL sp_registrar_pago_estudiante(?, 10, 'efectivo', ?, NULL)", [september[0].id, admins[0].id]);
      const departure = { id, estado: 'trasladado_salida', fecha_retiro: '2026-08-20', motivo_retiro: 'Mudanza ficticia' };
      assert.equal((await call('PATCH', { ...departure, fecha_retiro: '2026-07-01' })).status, 400);
      const exit = await call('PATCH', departure);
      assert.equal(exit.status, 200, JSON.stringify(exit));
      assert.equal((await call('PATCH', departure)).status, 409);
      const [remaining] = await pool.execute<RowDataPacket[]>(
        "SELECT mes, estado FROM cuotas_estudiante WHERE id_matricula=? AND tipo_cuota='pension' ORDER BY mes", [id]);
      assert.deepEqual(remaining.map((fee) => fee.estado),
        ['pendiente', 'pendiente', 'pagado_parcial', 'anulado', 'anulado', 'anulado']);
      const attempts = await Promise.all([c, d].map((s) => call('POST', { ...transfer, id_estudiante: s.id })));
      assert.deepEqual(attempts.map((r) => r.status).sort(), [201, 409]);
      const final = await call('GET', undefined, admin, { anio: '2026' });
      assert.equal(final.status, 200);
      assert(Array.isArray(final.response.enrollments) && final.response.enrollments.some(
        (row) => row.id === id && row.estado === 'trasladado_salida' && row.colegio_origen === transfer.colegio_origen));
      console.log('OK: roles, matrícula primaria, traslado secundaria, duplicados, vacantes concurrentes, cuotas y conservación de abonos.');
    } finally {
      await pool.end();
    }
  } finally {
    if (started) docker(['stop', name]);
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
