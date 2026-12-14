import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { setTimeout } from 'node:timers/promises';
import type { NextApiRequest, NextApiResponse } from 'next';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import { normalizeAttendanceCode, qrPattern, type AttendanceMark, type AttendancePerson, type CardRow, type IssuedCard } from '../src/lib/asistencia-qr';
import { entryState, type AttendanceReview } from '../src/lib/attendance-review';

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
    docker(['exec', '-i', name, 'mysql', '--default-character-set=utf8mb4', ...root, 'seruna_db'],
      readFileSync('database/migrations/004_jornadas_revision_asistencia.sql'));
    Object.assign(process.env, {
      DB_HOST: '127.0.0.1', DB_PORT: docker(['port', name, '3306/tcp']).split(':').at(-1),
      DB_USER: 'root', DB_PASSWORD: password, DB_NAME: 'seruna_db', AUTH_SECRET: randomBytes(32).toString('hex'),
    });
    const { default: pool } = await import('../src/lib/db');
    try {
      const { default: handler } = await import('../pages/api/asistencia-qr');
      const { default: review } = await import('../pages/api/admin/attendance-review');
      const { default: myAttendance } = await import('../pages/api/docente/mi-asistencia');
      const { default: myStudentAttendance } = await import('../pages/api/estudiante/mi-asistencia');
      const { createSessionToken, normalizeSessionUser } = await import('../src/lib/session');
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
      async function student(tag: string, enrolled: boolean, dni = enrolled ? '87654321' : '87654322') {
        const [u] = await pool.execute<ResultSetHeader>(`
          INSERT INTO usuarios (nombre,apellidos,email,password_hash,rol) VALUES (?,'Ficticio',?,'unused','estudiante')
        `, [tag, tag.toLowerCase() + '@example.test']);
        const [e] = await pool.execute<ResultSetHeader>(`
          INSERT INTO estudiantes (id_usuario,dni,nombre,apellido_paterno,apellido_materno,fecha_nacimiento)
          VALUES (?,?,?,'Ficticio','Prueba','2014-05-01')
        `, [u.insertId, dni, tag]);
        if (enrolled) await pool.execute(`
          INSERT INTO matriculas (id_estudiante,id_grado_seccion,anio,tipo_ingreso,fecha_matricula,estado)
          VALUES (?,?,?,'nuevo',?,'activo')
        `, [e.insertId, section, year, year + '-01-01']);
        return { id: e.insertId, token: createSessionToken(u.insertId) };
      }
      const a = await student('QR-FICTICIO', true), b = await student('QR-SIN-MATRICULA', false);
      const stringProfile = { id: 1, rol: 'estudiante' as const, nombre: 'QA', apellidos: 'Ficticio',
        email: 'perfil-qr@example.test', avatar_url: null, profile_id: String(a.id) };
      assert.equal(normalizeSessionUser(stringProfile)?.profile_id, a.id);
      assert.equal(normalizeSessionUser({ ...stringProfile, profile_id: '1e2' }), null);
      assert.equal(normalizeSessionUser({ ...stringProfile, profile_id: null }), null);
      const [teacherUser] = await pool.execute<ResultSetHeader>(`
        INSERT INTO usuarios (nombre,apellidos,email,password_hash,rol)
        VALUES ('Docente','Ficticio','docente-qr@example.test','unused','docente')
      `);
      await pool.execute(`
        INSERT INTO profesores (id,id_usuario,dni,nombre,apellido_paterno,apellido_materno)
        VALUES (?,?,'87654321','Docente','Ficticio','QR')
      `, [a.id, teacherUser.insertId]);
      async function call(method: string, query = {}, body?: object, token = admin, route = handler) {
        let code = 200;
        let data: unknown;
        const headers: Record<string, string> = {};
        const res = { setHeader(key: string, value: string) { headers[key] = value; },
          status(status: number) { code = status; return this; }, json(value: unknown) { data = value; return this; } };
        await route({ method, query, body, cookies: { auth_token: token } } as unknown as NextApiRequest, res as unknown as NextApiResponse);
        return { code, data, headers };
      }
      const post = (body: object) => call('POST', {}, body);
      const reviewPost = (body: object, token = admin) => call('POST', {}, body, token, review);
      const dayOfWeek = (date: string) => new Date(date + 'T00:00:00Z').getUTCDay() || 7;
      const hours = { inicio: '00:00', fin: '23:59', tolerancia: 0 };
      assert.equal(entryState('08:10:59', { inicio: '08:00', tolerancia: 10 }), 'presente');
      assert.equal(entryState('08:11:00', { inicio: '08:00', tolerancia: 10 }), 'tardanza');
      assert.equal(entryState('12:00', null), 'presente');
      assert.equal((await reviewPost({ accion: 'programar', grupo: 'docente', anio: year, destino: a.id,
        dias: [dayOfWeek(today)], ...hours }, a.token)).code, 403);
      for (const [grupo, destino] of [['estudiante', section], ['docente', a.id]]) {
        const schedule = { accion: 'programar', grupo, anio: year, destino, dias: [dayOfWeek(today)], ...hours };
        const result = await reviewPost(schedule);
        assert.equal(result.code, 200, JSON.stringify(result));
        assert.equal((await reviewPost({ ...schedule, fin: '00:01', tolerancia: 20 })).code, 400);
      }
      assert.equal((await call('GET', {}, undefined, '')).code, 401);
      assert.equal((await call('POST', {}, { action: 'emitir', estudiante: a.id }, a.token)).code, 403);
      assert.equal((await post({ action: 'emitir', estudiante: b.id })).code, 409);
      const listed = await call('GET', { vista: 'carnets', q: 'QR-FICTICIO' });
      assert.equal(listed.code, 200, JSON.stringify(listed));
      const students = (listed.data as { students: CardRow[] }).students;
      assert.equal(students.length, 1);
      assert.equal(students[0].emitido, 0);
      const issued = await post({ action: 'emitir', estudiante: a.id });
      assert.equal(issued.code, 201, JSON.stringify(issued));
      assert.equal(issued.headers['Cache-Control'], 'private, no-store');
      const oldCard = issued.data as IssuedCard;
      assert.match(oldCard.codigo, qrPattern);
      const legacy = 'SERUNA1.' + 'aB1_'.repeat(10) + 'bcd';
      assert.equal(normalizeAttendanceCode(legacy), legacy);
      assert.equal(normalizeAttendanceCode('abcd-0123-wxyz-4567'), 'SERUNA2.ABCD0123WXYZ4567');
      assert(!oldCard.codigo.includes('QR-FICTICIO'));
      const [tokens] = await pool.execute<RowDataPacket[]>('SELECT token_hash FROM tokens_qr WHERE id_ref=?', [a.id]);
      assert.equal(tokens[0].token_hash, createHash('sha256').update(oldCard.codigo).digest('hex'));
      const second = await post({ action: 'emitir', estudiante: a.id });
      assert.equal(second.code, 201, JSON.stringify(second));
      const card = second.data as IssuedCard;
      assert.notEqual(card.codigo, oldCard.codigo);
      const issueTeacher = () => post({ action: 'emitir', docente: a.id });
      assert.equal((await call('POST', {}, { action: 'emitir', docente: a.id }, createSessionToken(teacherUser.insertId))).code, 403);
      assert.equal((await post({ action: 'emitir', docente: a.id, estudiante: a.id })).code, 400);
      const teacherList = await call('GET', { vista: 'carnets', grupo: 'docente', q: 'Docente Ficticio' });
      assert.equal(teacherList.code, 200, JSON.stringify(teacherList));
      assert.deepEqual((teacherList.data as { teachers: CardRow[] }).teachers.map(({ id, emitido }) => ({ id, emitido })), [{ id: a.id, emitido: 0 }]);
      const initialTeacher = await issueTeacher();
      assert.equal(initialTeacher.code, 201, JSON.stringify(initialTeacher));
      const firstTeacherCard = initialTeacher.data as IssuedCard;
      assert.equal(firstTeacherCard.grupo, 'docente');
      assert.equal(firstTeacherCard.vence, year + '-12-31');
      assert.equal(firstTeacherCard.seccion, null);
      const reissuedTeacher = await issueTeacher();
      assert.equal(reissuedTeacher.code, 201);
      const teacherCard = reissuedTeacher.data as IssuedCard;
      const markTeacher = (tipo: 'entrada' | 'salida') => post({ action: 'marcar', codigo: teacherCard.codigo, tipo });
      const byDni = (grupo: 'estudiante' | 'docente', tipo: 'entrada' | 'salida', dni = '87654321') =>
        post({ action: 'marcar_dni', dni, id: a.id, grupo, tipo });
      const lookup = { action: 'buscar_dni', dni: '87654321' };
      assert.equal((await call('POST', {}, lookup, a.token)).code, 403);
      assert.equal((await call('POST', {}, { action: 'marcar_dni', dni: '87654321', id: a.id, grupo: 'estudiante', tipo: 'entrada' }, a.token)).code, 403);
      assert.deepEqual((await post({ action: 'buscar_dni', dni: '87654322' })).data, { personas: [] });
      const found = await post(lookup);
      assert.equal(found.code, 200);
      assert.deepEqual((found.data as { personas: AttendancePerson[] }).personas.map(p => [p.id, p.grupo]),
        [[a.id, 'estudiante'], [a.id, 'docente']]);
      assert.equal((await byDni('estudiante', 'entrada', '87654322')).code, 409);
      assert.equal((await post({ action: 'marcar', codigo: firstTeacherCard.codigo, tipo: 'entrada' })).code, 404);
      await pool.execute('UPDATE usuarios SET activo=0 WHERE id=?', [teacherUser.insertId]);
      assert.equal((await issueTeacher()).code, 409);
      assert.equal((await markTeacher('entrada')).code, 409);
      await pool.execute('UPDATE usuarios SET activo=1 WHERE id=?', [teacherUser.insertId]);
      await pool.execute('UPDATE profesores SET activo=0 WHERE id=?', [a.id]);
      assert.equal((await markTeacher('entrada')).code, 409);
      await pool.execute('UPDATE profesores SET activo=1 WHERE id=?', [a.id]);
      const teacherEntries = await Promise.all([markTeacher('entrada'), markTeacher('entrada')]);
      assert.deepEqual(teacherEntries.map((r) => r.code).sort(), [201, 409]);
      const teacherEntry = (teacherEntries.find(r => r.code === 201)?.data as { attendance: AttendanceMark }).attendance;
      assert.equal(teacherEntry.estado, entryState(teacherEntry.hora, hours));
      assert.equal((await byDni('docente', 'salida')).code, 201);
      assert.equal((await markTeacher('salida')).code, 409);
      const [teacherMarks] = await pool.execute<RowDataPacket[]>(
        'SELECT id_profesor,tipo FROM asistencia_docentes WHERE id_profesor=? ORDER BY id', [a.id]);
      assert.deepEqual(teacherMarks.map((m) => [m.id_profesor, m.tipo]), [[a.id, 'entrada'], [a.id, 'salida']]);
      assert.equal((await post({ action: 'revocar', docente: a.id })).code, 200);
      assert.equal((await markTeacher('entrada')).code, 404);
      const teacherToken = createSessionToken(teacherUser.insertId);
      const historyFor = (token: string, query = {}) => call('GET', query, undefined, token, myAttendance);
      assert.equal((await historyFor(admin)).code, 403);
      assert.equal((await historyFor(a.token)).code, 403);
      assert.equal((await historyFor(teacherToken, { fecha: '2026-02-30' })).code, 400);
      const ownDay = await historyFor(teacherToken);
      assert.equal(ownDay.code, 200, JSON.stringify(ownDay));
      const ownHistory = ownDay.data as { fecha: string; hoy: string; marks: { tipo: string }[] };
      assert.equal(ownHistory.fecha, today);
      assert.equal(ownHistory.hoy, today);
      assert.deepEqual(ownHistory.marks.map((row) => row.tipo), ['entrada', 'salida']);
      assert.equal((await post({ action: 'marcar', codigo: oldCard.codigo, tipo: 'entrada' })).code, 404);
      assert.equal((await post({ action: 'marcar', codigo: card.codigo, tipo: 'clase' })).code, 400);
      const mark = (tipo: 'entrada' | 'salida') => post({ action: 'marcar', codigo: card.codigo, tipo });
      const concurrent = await Promise.all([mark('entrada'), mark('entrada')]);
      assert.deepEqual(concurrent.map((r) => r.code).sort(), [201, 409], JSON.stringify(concurrent));
      const entry = (concurrent.find((r) => r.code === 201)?.data as { attendance: AttendanceMark }).attendance;
      assert.equal(entry.fecha, today);
      assert.equal(entry.tipo, 'entrada');
      assert.equal(entry.estado, entryState(entry.hora, hours));
      assert.equal((await byDni('estudiante', 'entrada')).code, 409);
      assert.equal((await byDni('estudiante', 'salida')).code, 201);
      const studentDay = await call('GET', { fecha: today, estudiante: String(b.id) }, undefined, a.token, myStudentAttendance);
      assert.equal(studentDay.code, 200, JSON.stringify(studentDay));
      assert.deepEqual((studentDay.data as { marks: { tipo: string }[] }).marks.map((row) => row.tipo), ['entrada', 'salida']);
      const unrelated = await call('GET', { fecha: today }, undefined, b.token, myStudentAttendance);
      assert.deepEqual(unrelated.data, { fecha: today, hoy: today, marks: [] });
      assert.equal((await call('GET', {}, undefined, teacherToken, myStudentAttendance)).code, 403);
      const day = await call('GET', { fecha: today });
      assert.equal(day.code, 200, JSON.stringify(day));
      const history = (day.data as { marks: AttendanceMark[] }).marks;
      assert.equal(history.length, 4);
      assert.deepEqual(history.map((m) => m.grupo + ':' + m.tipo).sort(),
        ['docente:entrada', 'docente:salida', 'estudiante:entrada', 'estudiante:salida']);
      const [marks] = await pool.query<RowDataPacket[]>('SELECT id_grado_seccion,id_token_qr,id_registro_manual FROM registros_asistencia ORDER BY id');
      assert(marks.every((row) => row.id_grado_seccion === section));
      assert(marks[0].id_token_qr && !marks[0].id_registro_manual);
      assert.equal(marks[1].id_token_qr, null);
      assert.equal(marks[1].id_registro_manual, admins[0].id);
      await pool.execute("UPDATE matriculas SET estado='retirado' WHERE id_estudiante=?", [a.id]);
      assert.equal((await mark('salida')).code, 409, 'Un carnet no sustituye una matrícula vigente');
      await pool.execute("UPDATE matriculas SET estado='activo' WHERE id_estudiante=?", [a.id]);
      await pool.execute("UPDATE tokens_qr SET fecha_exp='2001-01-01' WHERE id_ref=? AND activo=1", [a.id]);
      assert.equal((await mark('entrada')).code, 404);
      const replacements = await Promise.all([
        post({ action: 'emitir', estudiante: a.id }), post({ action: 'emitir', estudiante: a.id }),
      ]);
      assert.deepEqual(replacements.map((result) => result.code), [201, 201]);
      const [current] = await pool.execute<RowDataPacket[]>(
        "SELECT token_hash FROM tokens_qr WHERE tipo_usuario='estudiante' AND id_ref=? AND activo=1", [a.id]);
      assert.equal(current.length, 1);
      const cards = replacements.map((result) => result.data as IssuedCard);
      assert.notEqual(cards[0].codigo, cards[1].codigo);
      assert(cards.some((issuedCard) => createHash('sha256').update(issuedCard.codigo).digest('hex') === current[0].token_hash));
      assert.equal((await post({ action: 'revocar', estudiante: a.id })).code, 200);
      for (const issuedCard of cards) {
        assert.equal((await post({ action: 'marcar', codigo: issuedCard.codigo, tipo: 'salida' })).code, 404);
      }
      const [active] = await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS n FROM tokens_qr WHERE activo=1');
      assert.equal(active[0].n, 0);
      const [zone] = await pool.query<RowDataPacket[]>('SELECT @@session.time_zone AS zone');
      assert.equal(zone[0].zone, 'SYSTEM');
      const todayScope = { grupo: 'estudiante', destino: section, fecha: today };
      const daily = async (scope: { fecha: string; destino: number; grupo: string }) => {
        const result = await call('GET', { ...scope, destino: String(scope.destino), vista: 'revision' }, undefined, admin, review);
        assert.equal(result.code, 200, JSON.stringify(result));
        return (result.data as AttendanceReview).personas;
      };
      const [present] = (await daily(todayScope)).filter(person => person.id === a.id);
      assert(present.entrada?.hora);
      const justification = { ...todayScope, accion: 'justificacion', persona: a.id, version: present.entrada.version,
        motivo: 'Motivo ficticio con hora registrada' };
      assert.equal((await reviewPost(justification)).code, 200);
      assert.equal((await reviewPost(justification)).code, 409);
      const [justified] = (await daily(todayScope)).filter(person => person.id === a.id);
      assert.equal(justified.entrada?.estado, 'justificado');
      assert.equal(justified.entrada?.hora, present.entrada.hora);

      const yesterday = new Date(Date.parse(today + 'T00:00:00Z') - 86400000).toISOString().slice(0, 10);
      if (yesterday.startsWith(String(year))) {
        const other = await student('QR-BATCH', true, '87654323');
        assert.equal((await reviewPost({ accion: 'programar', grupo: 'estudiante', destino: section,
          anio: year, dias: [dayOfWeek(yesterday)], ...hours })).code, 200);
        const yesterdayScope = { ...todayScope, fecha: yesterday };
        const people = [a.id, other.id];
        const absences = { ...yesterdayScope, accion: 'ausencia', personas: people, motivo: 'Cierre de prueba' };
        assert.equal((await reviewPost({ ...absences, fecha: today })).code, 409);
        assert.deepEqual((await reviewPost(absences)).data, { total: 2 });
        const before = (await daily(yesterdayScope)).filter(p => people.includes(p.id));
        assert(before.every(p => p.entrada?.estado === 'ausente' && p.entrada.hora === null));
        const batch = { ...yesterdayScope, accion: 'justificacion_lote', motivo: 'Motivo común de prueba',
          personas: before.map(p => ({ id: p.id, version: p.entrada?.version })) };
        assert.deepEqual((await reviewPost(batch)).data, { total: 2 });
        assert.equal((await reviewPost(batch)).code, 409);
        const after = (await daily(yesterdayScope)).filter(p => people.includes(p.id));
        assert(after.every(p => p.entrada?.estado === 'justificado' && p.entrada.hora === null));
      }
      console.log('OK: QR, DNI, jornadas, tardanza, vigencia, concurrencia, faltas y justificaciones.');
    } finally { await pool.end(); }
  } finally { docker(['stop', name]); }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
