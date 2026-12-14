import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { setTimeout } from 'node:timers/promises';
import type { NextApiRequest, NextApiResponse } from 'next';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { TeacherRoster } from '../src/lib/teacher-roster';

const name = 'seruna-teacher-roster-' + randomBytes(6).toString('hex');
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
    docker(['exec', '-i', name, 'mysql', '--default-character-set=utf8mb4', ...root],
      readFileSync('database/seruna_db_v3.2_completa.sql'));
    Object.assign(process.env, {
      DB_HOST: '127.0.0.1', DB_PORT: docker(['port', name, '3306/tcp']).split(':').at(-1),
      DB_USER: 'root', DB_PASSWORD: password, DB_NAME: 'seruna_db', AUTH_SECRET: randomBytes(32).toString('hex'),
    });
    const { default: db } = await import('../src/lib/db');
    try {
      const { default: handler } = await import('../pages/api/maestros/[id]/estudiantes');
      const { default: overview } = await import('../pages/api/teacher-dashboard/[id]');
      const { createSessionToken } = await import('../src/lib/session');
      async function makeUser(key: string, role: 'docente' | 'estudiante') {
        const [u] = await db.execute<ResultSetHeader>(`INSERT INTO usuarios
          (nombre,apellidos,email,password_hash,rol,activo) VALUES (?,'Prueba Roster',?,'unused',?,1)`,
        [key, `${key}@example.test`, role]);
        const table = role === 'docente' ? 'profesores' : 'estudiantes';
        const [p] = await db.execute<ResultSetHeader>(`INSERT INTO ${table}
          (id_usuario,dni,nombre,apellido_paterno,apellido_materno${role === 'estudiante' ? ',fecha_nacimiento' : ''})
          VALUES (?, ?, ?, 'Prueba','Roster'${role === 'estudiante' ? ",'2014-01-01'" : ''})`,
        [u.insertId, key, key]);
        return { id: p.insertId, token: createSessionToken(u.insertId) };
      }
      const docente = await makeUser('Docente1', 'docente');
      const otro = await makeUser('Docente2', 'docente');
      const [sections] = await db.query<RowDataPacket[]>(
        "SELECT id FROM grados_secciones WHERE nivel='primaria' AND activo=1 ORDER BY grado, id LIMIT 3");
      const [areas] = await db.query<RowDataPacket[]>(
        "SELECT id FROM areas_curriculares WHERE nivel IN ('primaria','ambos') AND activo=1 ORDER BY id LIMIT 2");
      assert.equal(areas.length, 2);
      const [own, foreign, empty] = sections.map((row) => row.id);
      for (const [area, section, teacher, active] of [
        [areas[0].id, own, docente.id, 1], [areas[1].id, own, docente.id, 1],
        [areas[0].id, foreign, otro.id, 1], [areas[1].id, foreign, docente.id, 0],
        [areas[0].id, empty, docente.id, 1],
      ]) {
        await db.execute(`INSERT INTO cursos (id_area,id_grado_seccion,anio,id_profesor,nombre,activo)
          VALUES (?,?,2026,?,'Curso de prueba',?)`, [area, section, teacher, active]);
      }
      const students = await Promise.all([1, 2, 3, 4, 5, 6].map((i) => makeUser(`Alumno${i}`, 'estudiante')));
      for (const [i, section, state, date] of [
        [0, own, 'activo', '2026-03-10'], [1, own, 'activo', '2026-09-10'],
        [2, foreign, 'activo', '2026-03-10'], [3, own, 'retirado', '2026-03-10'],
        [4, own, 'activo', '2030-03-10'], [5, own, 'activo', '2026-03-10'],
      ] as const) {
        await db.execute(`INSERT INTO matriculas (id_estudiante,id_grado_seccion,anio,estado,fecha_matricula,tipo_ingreso)
          VALUES (?,?,2026,?,?,?)`, [students[i].id, section, state, date, i === 1 ? 'traslado_entrada' : 'nuevo']);
      }
      await db.execute('UPDATE estudiantes SET deleted_at=NOW() WHERE id=?', [students[5].id]);

      async function call(id: number, token?: string, route = handler) {
        let code = 200;
        let data: unknown;
        const res = { setHeader() {}, status(value: number) { code = value; return this; },
          json(payload: unknown) { data = payload; return this; } };
        await route({ method: 'GET', query: { id: String(id) }, cookies: { auth_token: token } } as unknown as NextApiRequest,
          res as unknown as NextApiResponse);
        return { code, data };
      }
      assert.equal((await call(docente.id)).code, 401);
      assert.equal((await call(otro.id, docente.token)).code, 403);
      assert.equal((await call(docente.id, students[0].token)).code, 403);
      const response = await call(docente.id, docente.token);
      assert.equal(response.code, 200, JSON.stringify(response));
      const roster = response.data as TeacherRoster;
      assert.equal(roster.anio, 2026);
      assert.deepEqual(roster.students.map((s) => s.id), [students[0].id, students[1].id]);
      assert.deepEqual(roster.students.map((s) => s.dni), ['Alumno1', 'Alumno2']);
      assert.deepEqual(roster.courses.map((c) => c.id_grado_seccion), [own, own, empty]);
      const summary = await call(docente.id, docente.token, overview);
      assert.equal((summary.data as { studentsCount: number }).studentsCount, roster.students.length);
      await db.query('UPDATE anio_escolar_config SET activo=0 WHERE anio=2026');
      assert.deepEqual((await call(docente.id, docente.token)).data, { anio: null, courses: [], students: [] });
      console.log(`OK MySQL ${version}: alcance docente, matrícula activa y traslado, exclusiones, lista sin duplicados y coherencia con el resumen.`);
    } finally { await db.end(); }
  } finally { docker(['stop', name]); }
}

main().catch((error) => { console.error(String(error.stderr ?? error.message).replaceAll(password, '[temporal]')); process.exitCode = 1; });
