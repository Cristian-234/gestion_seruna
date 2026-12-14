import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { setTimeout } from 'node:timers/promises';
import type { NextApiRequest, NextApiResponse } from 'next';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { AcademicCatalog, AcademicCourse } from '../src/lib/academico';
import type { WeeklySchedule } from '../src/lib/school-schedule';

const name = 'seruna-academico-test-' + randomBytes(6).toString('hex');
const password = randomBytes(18).toString('hex');
const root = ['-uroot', '-p' + password];
const maria = process.env.SERUNA_TEST_MARIADB === '1';
const docker = (args: string[], input?: Buffer) => execFileSync('docker', args, {
  input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'],
}).trim();

async function main() {
  docker(['run', '-d', '--rm', '--name', name, '-p', '127.0.0.1::3306',
    '-e', 'MYSQL_ROOT_PASSWORD=' + password, '-e', 'MYSQL_ROOT_HOST=%', maria ? 'mariadb:10.4.32' : 'mysql:8.0']);
  try {
    let version = '';
    for (let i = 0; i < 90 && !version; i++) {
      try { version = docker(['exec', name, 'mysql', '--protocol=tcp', ...root, '-Nse', 'SELECT VERSION()']); }
      catch { await setTimeout(1000); }
    }
    assert.match(version, maria ? /^10\.4\..*MariaDB/ : /^8\.0\./);
    console.log(version);
    docker(['exec', '-i', name, 'mysql', '--default-character-set=utf8mb4', ...root],
      readFileSync('database/seruna_db_v3.2_completa.sql'));
    docker(['exec', '-i', name, 'mysql', ...root, 'seruna_db'], readFileSync('database/migrations/001_horarios_curso.sql'));
    docker(['exec', '-i', name, 'mysql', '--default-character-set=utf8mb4', ...root, 'seruna_db'],
      readFileSync('database/migrations/002_licencias_docentes.sql'));
    Object.assign(process.env, {
      DB_HOST: '127.0.0.1', DB_PORT: docker(['port', name, '3306/tcp']).split(':').at(-1),
      DB_USER: 'root', DB_PASSWORD: password, DB_NAME: 'seruna_db', AUTH_SECRET: randomBytes(32).toString('hex'),
    });
    const { default: pool } = await import('../src/lib/db');
    try {
      const { default: handler } = await import('../pages/api/academico');
      const { default: teacherSchedule } = await import('../pages/api/horario/[id]');
      const { default: studentSchedule } = await import('../pages/api/estudiantes/[id]/horario');
      const { default: teacherLeave } = await import('../pages/api/docente/licencias');
      const { default: adminLeave } = await import('../pages/api/admin/leave-requests');
      const { default: teacherNotices } = await import('../pages/api/maestros/anuncio');
      const { default: studentNotices } = await import('../pages/api/notices/[studentId]');
      const { default: schoolNotices } = await import('../pages/api/comunicados/index');
      const { default: schoolNotice } = await import('../pages/api/comunicados/[id]');
      const { default: guardianNotices } = await import('../pages/api/apoderado/comunicados');
      const { default: studentDashboard } = await import('../pages/api/student-dashboard/[id]');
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
      async function call(method: string, query = {}, body?: object, token = admin,
        route: (req: NextApiRequest, res: NextApiResponse) => Promise<unknown> = handler) {
        let code = 200;
        let data: unknown;
        const res = { setHeader() {}, status(status: number) { code = status; return this; },
          json(value: unknown) { data = value; return this; } };
        await route({ method, query, body, cookies: { auth_token: token } } as unknown as NextApiRequest, res as unknown as NextApiResponse);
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
      const block = (dia: number, hora_inicio: string, hora_fin: string) => ({ dia, hora_inicio, hora_fin });
      const monday = block(1, '08:00', '09:30');
      const wednesday = block(3, '10:00', '11:30');
      const crossing = block(1, '08:30', '09:00');
      const mathCourse = await post({ action: 'curso', anio: 2026, id_area: mat.id, id_grado_seccion: secondA.id,
        nombre: 'Matemática', descripcion: '', id_profesor: a.id, bloques: [wednesday, monday] });
      assert.equal(mathCourse.code, 201, JSON.stringify(mathCourse));
      const anotherArea = catalog.areas.find((item) => item.activo && item.id !== mat.id
        && ['secundaria', 'ambos', 'todos'].includes(item.nivel))!;
      const nextCourse = { action: 'curso', anio: 2026, id_area: anotherArea.id, id_grado_seccion: secondA.id,
        nombre: 'Curso consecutivo', id_profesor: b.id };
      const sectionConflict = await post({ ...nextCourse, bloques: [crossing] });
      assert.equal(sectionConflict.code, 409);
      assert.match((sectionConflict.data as { error: string }).error, /La sección/);
      assert.equal((await post({ ...nextCourse, bloques: [monday, crossing] })).code, 409);
      assert.equal((await post({ ...nextCourse, bloques: [block(1, '11:30', '10:00')] })).code, 400);
      const consecutive = await post({ ...nextCourse, bloques: [block(1, '09:30', '10:00')] });
      assert.equal(consecutive.code, 201, JSON.stringify(consecutive));
      const course = { action: 'curso', anio: 2026, id_area: areaId, id_grado_seccion: primary.id,
        nombre: 'Curso ficticio', descripcion: '', id_profesor: null };
      assert.equal((await post({ ...course, anio: 2101 })).code, 400);
      assert.equal((await post({ ...course, id_grado_seccion: secondary.id })).code, 400);
      assert.equal((await post({ ...course, id_profesor: disabled.id })).code, 409);
      const teacherConflict = await post({ ...course, id_profesor: a.id, bloques: [crossing] });
      assert.equal(teacherConflict.code, 409);
      assert.match((teacherConflict.data as { error: string }).error, /El docente/);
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
      assert.deepEqual(assigned.bloques, []);
      assert.equal((await post({ ...edit, id_profesor: b.id, bloques: [crossing] })).code, 200);
      assert.equal((await post({ ...edit, id_profesor: a.id })).code, 409);
      assert.equal((await post({ ...edit, id_profesor: b.id, activo: false })).code, 200);
      assert.equal((await post({ ...edit, id_profesor: a.id, activo: true })).code, 409);
      assert.equal((await post({ ...edit, id_profesor: b.id, bloques: [] })).code, 200);

      const [studentUser] = await pool.execute<ResultSetHeader>(`INSERT INTO usuarios
        (nombre,apellidos,email,password_hash,rol,activo) VALUES ('Estudiante','Ficticio','horario@example.test','unused','estudiante',1)`);
      const [student] = await pool.execute<ResultSetHeader>(`INSERT INTO estudiantes
        (id_usuario,dni,nombre,apellido_paterno,apellido_materno,fecha_nacimiento)
        VALUES (?,'HORARIO-01','Estudiante','Ficticio','Prueba','2013-01-01')`, [studentUser.insertId]);
      const [enrollment] = await pool.execute<ResultSetHeader>(`INSERT INTO matriculas
        (id_estudiante,id_grado_seccion,anio,estado,fecha_matricula)
        VALUES (?,?,2026,'activo','2026-03-10')`, [student.insertId, secondA.id]);
      const ownTeacher = { id: String(a.id) };
      const ownStudent = { id: String(student.insertId) };
      const teacherToken = createSessionToken(a.user);
      const studentToken = createSessionToken(studentUser.insertId);
      assert.equal((await call('GET', ownTeacher, undefined, '', teacherSchedule)).code, 401);
      assert.equal((await call('GET', ownTeacher, undefined, createSessionToken(b.user), teacherSchedule)).code, 403);
      assert.equal((await call('GET', ownStudent, undefined, teacherToken, studentSchedule)).code, 403);
      const loadTeacher = await call('GET', ownTeacher, undefined, teacherToken, teacherSchedule);
      assert.equal(loadTeacher.code, 200, JSON.stringify(loadTeacher));
      assert.deepEqual((loadTeacher.data as WeeklySchedule).clases.map((row) => [row.dia, row.hora_inicio, row.curso]),
        [[1, '08:00', 'Matemática'], [3, '10:00', 'Matemática']]);
      const loadStudent = await call('GET', ownStudent, undefined, studentToken, studentSchedule);
      assert.equal(loadStudent.code, 200, JSON.stringify(loadStudent));
      assert.deepEqual((loadStudent.data as WeeklySchedule).clases.map((row) => [row.dia, row.hora_inicio, row.curso]),
        [[1, '08:00', 'Matemática'], [1, '09:30', 'Curso consecutivo'], [3, '10:00', 'Matemática']]);

      const bToken = createSessionToken(b.user);
      const leave = { type: 'Capacitación', description: 'Motivo ficticio', startDate: '2026-11-01', endDate: '2026-11-02' };
      assert.equal((await call('POST', {}, { ...leave, endDate: '2026-10-31' }, teacherToken, teacherLeave)).code, 400);
      assert.equal((await call('GET', {}, undefined, studentToken, teacherLeave)).code, 403);
      const submitted = await call('POST', {}, leave, teacherToken, teacherLeave);
      assert.equal(submitted.code, 201, JSON.stringify(submitted));
      const leaveId = (submitted.data as { id: number }).id;
      assert.deepEqual((await call('GET', {}, undefined, bToken, teacherLeave)).data, []);
      assert.equal((await call('DELETE', {}, { id: leaveId }, bToken, teacherLeave)).code, 404);
      assert.equal((await call('GET', {}, undefined, teacherToken, adminLeave)).code, 403);
      const review = { id: leaveId, rol: 'profesor', estado: 'Aprobado' };
      const reviewList = await call('GET', { rol: 'profesor' }, undefined, admin, adminLeave);
      assert.deepEqual((reviewList.data as { id: number }[]).map((r) => r.id), [leaveId]);
      assert.equal((await call('PUT', {}, review, admin, adminLeave)).code, 200);
      assert.equal((await call('PUT', {}, { ...review, estado: 'Rechazado' }, admin, adminLeave)).code, 409);
      assert.equal((await call('DELETE', {}, { id: leaveId }, teacherToken, teacherLeave)).code, 404);
      const anotherLeave = await call('POST', {}, leave, teacherToken, teacherLeave);
      assert.equal((await call('DELETE', {}, anotherLeave.data as { id: number }, teacherToken, teacherLeave)).code, 200);
      const history = await call('GET', {}, undefined, teacherToken, teacherLeave);
      assert.deepEqual((history.data as { estado: string }[]).map((r) => r.estado), ['Retirada', 'Aprobado']);

      await pool.execute(`INSERT INTO comunicados (titulo,contenido,id_autor,publico_objetivo,fecha_exp)
        VALUES ('Institucional docente','Aviso ficticio',?,'docentes',NULL),
          ('Institucional vencido','Aviso ficticio',?,'todos',NOW()-INTERVAL 1 DAY)`, [admins[0].id, admins[0].id]);
      const notice = { courseId: (mathCourse.data as { id: number }).id, title: 'Anuncio de curso', body: 'Mensaje ficticio' };
      assert.equal((await call('POST', {}, notice, bToken, teacherNotices)).code, 404);
      assert.equal((await call('GET', {}, undefined, '', teacherNotices)).code, 401);
      const posted = await call('POST', {}, notice, teacherToken, teacherNotices);
      assert.equal(posted.code, 201, JSON.stringify(posted));
      const noticeId = (posted.data as { id: number }).id;
      const update = { id: noticeId, title: 'Anuncio actualizado', body: notice.body };
      assert.equal((await call('PUT', {}, update, bToken, teacherNotices)).code, 404);
      assert.equal((await call('PUT', {}, update, teacherToken, teacherNotices)).code, 200);
      const board = await call('GET', {}, undefined, teacherToken, teacherNotices);
      assert.equal(board.code, 200, JSON.stringify(board));
      const teacherBoard = board.data as { received: { title: string }[]; published: { titulo: string }[] };
      assert.deepEqual(teacherBoard.received.map((item) => item.title), ['Institucional docente']);
      assert.deepEqual(teacherBoard.published.map((item) => item.titulo), [update.title]);
      const inbox = () => call('GET', { studentId: ownStudent.id }, undefined, studentToken, studentNotices);
      const validInbox = await inbox();
      assert.equal(validInbox.code, 200, JSON.stringify(validInbox));
      assert.deepEqual((validInbox.data as { title: string }[]).map((item) => item.title), [update.title]);
      const [guardianUser] = await pool.execute<ResultSetHeader>(`INSERT INTO usuarios
        (nombre,apellidos,email,password_hash,rol,activo) VALUES ('Apoderado','Ficticio','apoderado-avisos@example.test','unused','apoderado',1)`);
      await pool.execute(`INSERT INTO apoderados (id_usuario,dni,nombre,apellido_paterno,apellido_materno)
        VALUES (?,'AVISO-APO-01','Apoderado','Ficticio','Prueba')`, [guardianUser.insertId]);
      const guardianToken = createSessionToken(guardianUser.insertId);
      const draft = { titulo: 'Comunicado de prueba', contenido: 'Aviso ficticio', publico_objetivo: 'apoderados', fecha_exp: null, activo: false };
      assert.equal((await call('POST', {}, draft, teacherToken, schoolNotices)).code, 403);
      assert.equal((await call('GET', {}, undefined, '', schoolNotices)).code, 401);
      const createdNotice = await call('POST', {}, draft, admin, schoolNotices);
      assert.equal(createdNotice.code, 201, JSON.stringify(createdNotice));
      const bulletin = { id: String((createdNotice.data as { id: number }).id) };
      assert.equal((await call('GET', bulletin, undefined, guardianToken, schoolNotice)).code, 403);
      assert.equal((await call('GET', {}, undefined, teacherToken, guardianNotices)).code, 403);
      const guardianInbox = () => call('GET', {}, undefined, guardianToken, guardianNotices);
      assert.deepEqual((await guardianInbox()).data, []);
      assert.equal((await call('PUT', bulletin, { ...draft, activo: true, fecha_exp: '2000-01-01' }, admin, schoolNotice)).code, 400);
      const publishedBulletin = await call('PUT', bulletin, { ...draft, activo: true }, admin, schoolNotice);
      assert.equal(publishedBulletin.code, 200, JSON.stringify(publishedBulletin));
      const guardianPosted = await guardianInbox();
      assert.equal(guardianPosted.code, 200, JSON.stringify(guardianPosted));
      assert.deepEqual((guardianPosted.data as { title: string }[]).map((item) => item.title), [draft.titulo]);
      assert.deepEqual((await inbox()).data, validInbox.data);
      assert.equal((await call('PUT', bulletin, { ...draft, activo: true, publico_objetivo: 'todos' }, admin, schoolNotice)).code, 200);
      assert((await inbox()).data instanceof Array && ((await inbox()).data as { title: string }[]).some((item) => item.title === draft.titulo));
      const dashboard = await call('GET', ownStudent, undefined, studentToken, studentDashboard);
      assert.equal(dashboard.code, 200, JSON.stringify(dashboard));
      assert.deepEqual((dashboard.data as { notificaciones: { avisos: { titulo: string }[] } }).notificaciones.avisos.map((item) => item.titulo), [draft.titulo]);
      const staffBoard = (await call('GET', {}, undefined, teacherToken, teacherNotices)).data as typeof teacherBoard;
      assert(staffBoard.received.some((item) => item.title === draft.titulo));
      assert.equal((await call('DELETE', bulletin, undefined, studentToken, schoolNotice)).code, 403);
      assert.equal((await call('DELETE', bulletin, undefined, admin, schoolNotice)).code, 200);
      assert.deepEqual((await guardianInbox()).data, []);
      assert.equal(((await call('GET', bulletin, undefined, admin, schoolNotice)).data as { estado: string }).estado, 'no_publicado');
      await pool.execute("UPDATE matriculas SET estado='retirado' WHERE id=?", [enrollment.insertId]);
      assert.deepEqual((await call('GET', ownStudent, undefined, studentToken, studentSchedule)).data, { anio: 2026, clases: [] });
      assert.deepEqual((await inbox()).data, []);
      assert.equal((await call('DELETE', {}, { id: noticeId }, bToken, teacherNotices)).code, 404);
      assert.equal((await call('DELETE', {}, { id: noticeId }, teacherToken, teacherNotices)).code, 200);

      const collision = block(5, '12:00', '13:00');
      const race = await Promise.all([
        post({ ...edit, id_profesor: b.id, bloques: [collision] }),
        post({ action: 'editar_curso', id: (consecutive.data as { id: number }).id, nombre: 'Curso consecutivo',
          activo: true, id_profesor: b.id, bloques: [collision] }),
      ]);
      assert.deepEqual(race.map((result) => result.code).sort(), [200, 409]);
      assert.deepEqual((await call('GET', { anio: '2026', seccion: String(secondary.id) })).data, { courses: [] });
      assert.equal((await post({ ...edit, id_profesor: null })).code, 200);
      assert.equal((await post({ ...edit, activo: false, id_profesor: null })).code, 200);
      assert.equal((await post({ ...form, id: areaId, activo: false })).code, 200);
      assert.equal((await post({ ...edit, id_profesor: a.id })).code, 409);
      const [existing] = await pool.execute<RowDataPacket[]>('SELECT activo,id_profesor FROM cursos WHERE id=?', [courseId]);
      assert.deepEqual([existing[0].activo, existing[0].id_profesor], [0, null]);
      console.log('OK: catálogo, bloques semanales, cruces y concurrencia, reasignación, baja lógica y acceso docente/estudiante.');
      console.log('OK: licencias propias, retiro y revisión administrativa; avisos institucionales y anuncios limitados al curso.');
      console.log('OK: publicación administrativa, borradores, vigencia, alcance de destinatarios y retiro de avisos.');
    } finally { await pool.end(); }
  } finally { docker(['stop', name]); }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
