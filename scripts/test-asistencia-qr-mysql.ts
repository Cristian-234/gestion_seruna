import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { setTimeout } from 'node:timers/promises';
import type { NextApiRequest, NextApiResponse } from 'next';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { qrPattern, type AttendanceMark, type IssuedCard, type StudentCardRow } from '../src/lib/asistencia-qr';

const name = 'seruna-qr-test-' + randomBytes(6).toString('hex');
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
      const { default: handler } = await import('../pages/api/asistencia-qr');
      const { createSessionToken } = await import('../src/lib/session');
      const [admins] = await pool.query<RowDataPacket[]>("SELECT id FROM usuarios WHERE rol='admin'");
      const admin = createSessionToken(admins[0].id);
      const today = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Lima' }).format(new Date());
      const year = Number(today.slice(0, 4));
      await pool.query('UPDATE anio_escolar_config SET activo=0');
      await pool.execute(`INSERT INTO anio_escolar_config
        (anio,monto_matricula_primaria,monto_pension_primaria,monto_matricula_secundaria,monto_pension_secundaria,fecha_inicio_anio,fecha_fin_anio,activo)
        VALUES (?,0,0,0,0,?,?,1) AS nuevo
        ON DUPLICATE KEY UPDATE fecha_inicio_anio=nuevo.fecha_inicio_anio,fecha_fin_anio=nuevo.fecha_fin_anio,activo=1`,
      [year, year + '-01-01', year + '-12-31']);
      const [sections] = await pool.query<RowDataPacket[]>("SELECT id FROM grados_secciones WHERE nivel='primaria' AND activo=1 ORDER BY id LIMIT 1");
      const section = sections[0].id;
      async function student(tag: string, enrolled: boolean) {
        const [u] = await pool.execute<ResultSetHeader>(`
          INSERT INTO usuarios (nombre,apellidos,email,password_hash,rol) VALUES (?,'Ficticio',?,'unused','estudiante')
        `, [tag, tag.toLowerCase() + '@example.test']);
        const [e] = await pool.execute<ResultSetHeader>(`
          INSERT INTO estudiantes (id_usuario,dni,nombre,apellido_paterno,apellido_materno,fecha_nacimiento)
          VALUES (?,?,?,'Ficticio','Prueba','2014-05-01')
        `, [u.insertId, tag, tag]);
        if (enrolled) await pool.execute(`
          INSERT INTO matriculas (id_estudiante,id_grado_seccion,anio,tipo_ingreso,fecha_matricula,estado)
          VALUES (?,?,?,'nuevo',?,'activo')
        `, [e.insertId, section, year, year + '-01-01']);
        return { id: e.insertId, token: createSessionToken(u.insertId) };
      }
      const a = await student('QR-FICTICIO', true), b = await student('QR-SIN-MATRICULA', false);
      async function call(method: string, query = {}, body?: object, token = admin) {
        let code = 200;
        let data: unknown;
        const headers: Record<string, string> = {};
        const res = { setHeader(key: string, value: string) { headers[key] = value; },
          status(status: number) { code = status; return this; }, json(value: unknown) { data = value; return this; } };
        await handler({ method, query, body, cookies: { auth_token: token } } as unknown as NextApiRequest, res as unknown as NextApiResponse);
        return { code, data, headers };
      }
      const post = (body: object) => call('POST', {}, body);
      assert.equal((await call('GET', {}, undefined, '')).code, 401);
      assert.equal((await call('POST', {}, { action: 'emitir', estudiante: a.id }, a.token)).code, 403);
      assert.equal((await post({ action: 'emitir', estudiante: b.id })).code, 409);
      const listed = await call('GET', { vista: 'carnets', q: 'QR-FICTICIO' });
      assert.equal(listed.code, 200, JSON.stringify(listed));
      const students = (listed.data as { students: StudentCardRow[] }).students;
      assert.equal(students.length, 1);
      assert.equal(students[0].emitido, 0);
      const issued = await post({ action: 'emitir', estudiante: a.id });
      assert.equal(issued.code, 201, JSON.stringify(issued));
      assert.equal(issued.headers['Cache-Control'], 'private, no-store');
      const oldCard = issued.data as IssuedCard;
      assert.match(oldCard.codigo, qrPattern);
      assert(!oldCard.codigo.includes('QR-FICTICIO'));
      const [tokens] = await pool.execute<RowDataPacket[]>('SELECT token_hash FROM tokens_qr WHERE id_ref=?', [a.id]);
      assert.equal(tokens[0].token_hash, createHash('sha256').update(oldCard.codigo).digest('hex'));
      const second = await post({ action: 'emitir', estudiante: a.id });
      assert.equal(second.code, 201, JSON.stringify(second));
      const card = second.data as IssuedCard;
      assert.notEqual(card.codigo, oldCard.codigo);
      assert.equal((await post({ action: 'marcar', codigo: oldCard.codigo, tipo: 'entrada' })).code, 404);
      assert.equal((await post({ action: 'marcar', codigo: card.codigo, tipo: 'clase' })).code, 400);
      const mark = (tipo: 'entrada' | 'salida') => post({ action: 'marcar', codigo: card.codigo, tipo });
      const concurrent = await Promise.all([mark('entrada'), mark('entrada')]);
      assert.deepEqual(concurrent.map((r) => r.code).sort(), [201, 409], JSON.stringify(concurrent));
      const entry = (concurrent.find((r) => r.code === 201)?.data as { attendance: AttendanceMark }).attendance;
      assert.equal(entry.fecha, today);
      assert.equal(entry.tipo, 'entrada');
      assert.equal((await mark('salida')).code, 201);
      const day = await call('GET', { fecha: today });
      assert.equal(day.code, 200, JSON.stringify(day));
      assert.equal((day.data as { marks: AttendanceMark[] }).marks.length, 2);
      const [marks] = await pool.query<RowDataPacket[]>('SELECT id_grado_seccion,id_token_qr FROM registros_asistencia');
      assert(marks.every((row) => row.id_grado_seccion === section && !!row.id_token_qr));
      await pool.execute("UPDATE matriculas SET estado='retirado' WHERE id_estudiante=?", [a.id]);
      assert.equal((await mark('salida')).code, 409, 'Un carnet no sustituye una matrícula vigente');
      await pool.execute("UPDATE matriculas SET estado='activo' WHERE id_estudiante=?", [a.id]);
      await pool.execute("UPDATE tokens_qr SET fecha_exp='2001-01-01' WHERE id_ref=? AND activo=1", [a.id]);
      assert.equal((await mark('entrada')).code, 404);
      const replacement = await post({ action: 'emitir', estudiante: a.id });
      assert.equal(replacement.code, 201);
      assert.equal((await post({ action: 'revocar', estudiante: a.id })).code, 200);
      assert.equal((await post({ action: 'marcar', codigo: (replacement.data as IssuedCard).codigo, tipo: 'salida' })).code, 404);
      const [active] = await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS n FROM tokens_qr WHERE activo=1');
      assert.equal(active[0].n, 0);
      const [zone] = await pool.query<RowDataPacket[]>('SELECT @@session.time_zone AS zone');
      assert.equal(zone[0].zone, 'SYSTEM');
      console.log('OK: permisos, vigencia, hash, reposición, revocación, hora Lima, sección y marcaciones concurrentes.');
    } finally { await pool.end(); }
  } finally { docker(['stop', name]); }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
