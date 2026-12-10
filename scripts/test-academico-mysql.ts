import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { setTimeout } from 'node:timers/promises';
import type { NextApiRequest, NextApiResponse } from 'next';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { AcademicCatalog, AcademicCourse } from '../src/lib/academico';

const name = 'seruna-academico-test-' + randomBytes(6).toString('hex');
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
      const { default: handler } = await import('../pages/api/academico');
      const { createSessionToken } = await import('../src/lib/session');
      const [admins] = await pool.query<RowDataPacket[]>("SELECT id FROM usuarios WHERE rol='admin'");
      const admin = createSessionToken(admins[0].id);
      async function teacher(n: number, active: number) {
        const [user] = await pool.execute<ResultSetHeader>(`
          INSERT INTO usuarios (nombre,apellidos,email,password_hash,rol,activo)
          VALUES ('Docente','Ficticio',?,'unused','docente',?)
        `, [`academico-${n}@example.test`, active]);
        const [profile] = await pool.execute<ResultSetHeader>(`
          INSERT INTO profesores (id_usuario,dni,nombre,apellido_paterno,apellido_materno)
          VALUES (?,?,'Docente','Ficticio','Prueba')
        `, [user.insertId, 'CURSO-' + n]);
        return { id: profile.insertId, user: user.insertId };
      }
      const a = await teacher(1, 1), b = await teacher(2, 1), disabled = await teacher(3, 0);
      async function call(method: string, query = {}, body?: object, token = admin) {
        let code = 200;
        let data: unknown;
        const res = { setHeader() {}, status(status: number) { code = status; return this; },
          json(value: unknown) { data = value; return this; } };
        await handler({ method, query, body, cookies: { auth_token: token } } as unknown as NextApiRequest, res as unknown as NextApiResponse);
        return { code, data };
      }
      const post = (body: object) => call('POST', {}, body);
      assert.equal((await call('GET', {}, undefined, '')).code, 401);
      assert.equal((await call('GET', {}, undefined, createSessionToken(a.user))).code, 403);
      const overview = await call('GET');
      assert.equal(overview.code, 200, JSON.stringify(overview));
      const catalog = overview.data as AcademicCatalog;
      assert(catalog.areas.some((row) => row.capacidades > 0));
      assert.deepEqual(catalog.teachers.map((t) => t.id).sort(), [a.id, b.id].sort());
      const primary = catalog.sections.find((s) => s.nivel === 'primaria' && s.activo)!;
      const secondary = catalog.sections.find((s) => s.nivel === 'secundaria' && s.activo)!;
      const form = { action: 'area', nombre: 'Área ficticia', codigo_siagie: 'test-001', nivel: 'primaria', orden_display: 10, activo: true };
      const area = await post(form);
      assert.equal(area.code, 201, JSON.stringify(area));
      const areaId = (area.data as { id: number }).id;
      assert.equal((await post({ ...form, codigo_siagie: 'TEST-001' })).code, 409);
      const mat = catalog.areas.find((row) => row.codigo_siagie === '063')!;
      const mathList = await call('GET', { area: String(mat.id) });
      assert.equal(mathList.code, 200, JSON.stringify(mathList));
      assert.deepEqual((mathList.data as { capacidades: { codigo: string }[] }).capacidades.map((row) => row.codigo), ['C1', 'C2', 'C3', 'C4']);
      assert.equal((await call('GET', { area: String(mat.id) }, undefined, createSessionToken(a.user))).code, 403);
      const capability = { action: 'capacidad', id_area: areaId, codigo: 'c1', nombre: 'Capacidad ficticia', orden: 1, activo: true };
      const created = await post(capability);
      assert.equal(created.code, 201, JSON.stringify(created));
      const capabilityId = (created.data as { id: number }).id;
      assert.equal((await post({ ...capability, codigo: 'C1', orden: 2 })).code, 409);
      assert.equal((await post({ ...capability, codigo: 'C2' })).code, 409);
      assert.equal((await post({ ...capability, id: capabilityId, id_area: mat.id })).code, 404);
      assert.equal((await post({ ...capability, id: capabilityId, activo: false })).code, 200);
      const inactive = await call('GET', { area: String(areaId) });
      assert.deepEqual(inactive.data, { capacidades: [{ id: capabilityId, codigo: 'C1',
        nombre: 'Capacidad ficticia', orden: 1, activo: 0, en_uso: 0 }] });
      assert.equal((await post({ ...capability, id: capabilityId, activo: true })).code, 200);
      const updated = (await call('GET')).data as AcademicCatalog;
      assert.equal(Number(updated.areas.find((row) => row.id === areaId)?.capacidades), 1);
      const secondA = catalog.sections.find((s) => s.nivel === 'secundaria' && s.grado === 2 && s.seccion === 'A')!;
      const mathCourse = await post({ action: 'curso', anio: 2026, id_area: mat.id, id_grado_seccion: secondA.id,
        nombre: 'Matemática', descripcion: '', id_profesor: a.id });
      assert.equal(mathCourse.code, 201, JSON.stringify(mathCourse));
      const course = { action: 'curso', anio: 2026, id_area: areaId, id_grado_seccion: primary.id,
        nombre: 'Curso ficticio', descripcion: '', id_profesor: null };
      assert.equal((await post({ ...course, anio: 2101 })).code, 400);
      assert.equal((await post({ ...course, id_grado_seccion: secondary.id })).code, 400);
      assert.equal((await post({ ...course, id_profesor: disabled.id })).code, 409);
      const attempts = await Promise.all([post(course), post(course)]);
      assert.deepEqual(attempts.map((r) => r.code).sort(), [201, 409]);
      const courseId = (attempts.find((r) => r.code === 201)?.data as { id: number }).id;
      assert.equal((await post({ ...form, id: areaId, nivel: 'secundaria' })).code, 409);
      assert.equal((await post({ ...form, id: areaId, codigo_siagie: 'TEST-002' })).code, 409);
      assert.equal((await post({ ...form, id: areaId, nombre: 'Área actualizada' })).code, 200);
      const edit = { action: 'editar_curso', id: courseId, nombre: course.nombre, activo: true, descripcion: '' };
      assert.equal((await post({ ...edit, id_profesor: a.id })).code, 200);
      assert.equal((await post({ ...edit, id_profesor: b.id })).code, 200);
      const list = await call('GET', { anio: '2026', seccion: String(primary.id) });
      assert.equal(list.code, 200, JSON.stringify(list));
      const [assigned] = (list.data as { courses: AcademicCourse[] }).courses;
      assert.equal(assigned.id_profesor, b.id);
      assert.equal(assigned.profesor_disponible, 1);
      assert.equal(assigned.codigo_siagie, 'TEST-001');
      assert.equal(assigned.area, 'Área actualizada');
      assert.deepEqual((await call('GET', { anio: '2026', seccion: String(secondary.id) })).data, { courses: [] });
      assert.equal((await post({ ...edit, id_profesor: null })).code, 200);
      assert.equal((await post({ ...edit, activo: false, id_profesor: null })).code, 200);
      assert.equal((await post({ ...form, id: areaId, activo: false })).code, 200);
      assert.equal((await post({ ...edit, id_profesor: a.id })).code, 409);
      const [existing] = await pool.execute<RowDataPacket[]>('SELECT activo,id_profesor FROM cursos WHERE id=?', [courseId]);
      assert.deepEqual([existing[0].activo, existing[0].id_profesor], [0, null]);
      console.log('OK: capacidades por área, Matemática 2° A, permisos, niveles, duplicados, asignación, reasignación y baja lógica.');
    } finally { await pool.end(); }
  } finally { docker(['stop', name]); }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
