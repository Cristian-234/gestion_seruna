import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { setTimeout } from 'node:timers/promises';
import type { NextApiRequest, NextApiResponse } from 'next';
import type { RowDataPacket } from 'mysql2/promise';
import type { DocumentStorage } from '../src/lib/school-record-storage';

const name = 'seruna-fichas-test-' + randomBytes(6).toString('hex');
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
      const { schoolRecordsHandler } = await import('../pages/api/admin/school-records');
      const { createSessionToken } = await import('../src/lib/session');
      const { default: bcrypt } = await import('bcryptjs');
      const files = new Map<string, Buffer>();
      const storage: DocumentStorage = {
        async upload(bytes, ext) {
          const url = 'https://storage.example.test/private/' + (files.size + 1) + '.' + ext;
          files.set(url, bytes);
          return url;
        },
        download(url) { assert(files.has(url)); return url + '?temporary=true'; },
        async remove(url) { files.delete(url); },
      };
      const handler = schoolRecordsHandler(storage);
      const [admins] = await pool.query<RowDataPacket[]>("SELECT id FROM usuarios WHERE rol='admin'");
      const admin = createSessionToken(admins[0].id);
      async function call(method: string, query: Record<string, string>, body?: object, token = admin) {
        let code = 200;
        let data: unknown;
        const res = {
          setHeader() {},
          status(status: number) { code = status; return this; },
          json(value: unknown) { data = value; return this; },
          redirect(status: number, url: string) { code = status; data = url; return this; },
        };
        await handler({ method, body, query, cookies: { auth_token: token } } as unknown as NextApiRequest, res as unknown as NextApiResponse);
        return { code, data };
      }
      const student = { rol: 'estudiante', nombre: 'Estudiante', apellido_paterno: 'Ficticio', apellido_materno: 'Prueba',
        dni: 'TEST-ST-01', email: 'student@example.test', fecha_nacimiento: '2014-04-01', genero: 'F', codigo_siagie: 'TEST-SIAGIE',
        password: 'Fixture-Never-Reuse-1' };
      const guardian = { rol: 'apoderado', nombre: 'Apoderado', apellido_paterno: 'Ficticio', apellido_materno: 'Prueba',
        dni: 'TEST-AP-01', email: 'guardian@example.test', telefono_celular: '000000000', password: student.password };
      assert.equal((await call('GET', { rol: 'estudiante' }, undefined, '')).code, 401);
      const a = await call('POST', {}, student);
      const b = await call('POST', {}, guardian);
      assert.equal(a.code, 201, JSON.stringify(a));
      assert.equal(b.code, 201, JSON.stringify(b));
      const s = a.data as { id: number; id_usuario: number };
      const g = b.data as { id: number; id_usuario: number };
      assert.equal((await call('POST', {}, { ...student, email: 'duplicate@example.test' })).code, 409);
      const [duplicate] = await pool.query<RowDataPacket[]>("SELECT id FROM usuarios WHERE email='duplicate@example.test'");
      assert.equal(duplicate.length, 0, 'Cuenta duplicada debe revertirse');
      const updated = await call('PUT', { id: String(s.id) }, { ...student, apellido_paterno: 'Apellido compuesto', telefono: '000000001' });
      assert.equal(updated.code, 200);
      assert.equal((await call('PUT', { id: String(g.id) }, { ...guardian, ocupacion: 'Docencia' })).code, 200);
      const [account] = await pool.execute<RowDataPacket[]>('SELECT apellidos,password_hash FROM usuarios WHERE id=?', [s.id_usuario]);
      assert.equal(account[0].apellidos, 'Apellido compuesto Prueba');
      assert(await bcrypt.compare(student.password, account[0].password_hash));
      const other = await call('POST', {}, { ...student, dni: 'TEST-ST-02', codigo_siagie: '', email: 'other@example.test' });
      assert.equal(other.code, 201);
      const otherId = (other.data as { id: number }).id;
      assert.equal((await call('GET', { rol: 'estudiante' }, undefined, createSessionToken(g.id_usuario))).code, 403);
      const list = await call('GET', { rol: 'estudiante' });
      assert.equal(list.code, 200);
      assert(Array.isArray(list.data) && list.data[0].fecha_nacimiento === student.fecha_nacimiento);

      const relation = { id_estudiante: s.id, id_apoderado: g.id, parentesco: 'madre', es_apoderado_legal: true,
        puede_ver_pagos: false, puede_ver_notas: true, puede_ver_asistencia: false, puede_ver_obs: false };
      const vinculos = { recurso: 'vinculos' };
      const savedLink = await call('PUT', vinculos, relation);
      assert.equal(savedLink.code, 200, JSON.stringify(savedLink));
      const reverse = await call('GET', { ...vinculos, rol: 'apoderado', id: String(g.id) });
      assert(Array.isArray(reverse.data) && reverse.data[0].id_estudiante === s.id);
      const linkId = String(reverse.data[0].id);
      assert.equal(reverse.data[0].puede_ver_pagos, 0);
      assert.equal((await call('DELETE', { ...vinculos, id: linkId })).code, 200);
      const revoked = await call('GET', { ...vinculos, rol: 'apoderado', id: String(g.id) });
      assert(Array.isArray(revoked.data) && revoked.data[0].activo === 0);
      assert.equal((await call('PUT', vinculos, { ...relation, puede_ver_pagos: true })).code, 200);
      const restored = await call('GET', { ...vinculos, rol: 'estudiante', id: String(s.id) });
      assert(Array.isArray(restored.data) && restored.data.length === 1 && String(restored.data[0].id) === linkId);
      assert.equal(restored.data[0].puede_ver_pagos, 1);
      const [audit] = await pool.query<RowDataPacket[]>('SELECT accion FROM bitacora_usuarios');
      assert(audit.some(({ accion }) => accion === 'desvincular_apoderado'));

      const documents = { recurso: 'documentos', estudiante: String(s.id) };
      const metadata = { tipo: 'otros', nombre_archivo: 'expediente-ficticio.pdf', anio_escolar: 2026, observacion: 'Prueba' };
      assert.equal((await call('POST', documents, { ...metadata, archivo: Buffer.from('no es un PDF').toString('base64') })).code, 400);
      assert.equal(files.size, 0);
      const upload = await call('POST', documents, { ...metadata, archivo: Buffer.from('%PDF-1.4\nFixture').toString('base64') });
      assert.equal(upload.code, 201, JSON.stringify(upload));
      const doc = { ...documents, id: String((upload.data as { id: number }).id) };
      const wrong = { ...doc, estudiante: String(otherId) };
      assert.equal((await call('GET', wrong)).code, 404);
      assert.equal((await call('DELETE', wrong)).code, 404);
      assert.equal((await call('GET', doc, undefined, createSessionToken(g.id_usuario))).code, 403);
      assert.equal((await call('PATCH', doc, { ...metadata, observacion: 'Revisado' })).code, 200);
      const index = await call('GET', documents);
      assert(Array.isArray(index.data) && index.data.length === 1 && index.data[0].observacion === 'Revisado');
      assert(!('url_archivo' in index.data[0]));
      assert.equal((await call('GET', doc)).code, 302);
      assert.equal((await call('DELETE', doc)).code, 200);
      assert.equal(files.size, 0);
      assert.deepEqual((await call('GET', documents)).data, []);
      console.log('OK: fichas, altas atómicas, duplicados, permisos, revocación, bitácora y expediente con almacenamiento simulado.');
    } finally { await pool.end(); }
  } finally { docker(['stop', name]); }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
