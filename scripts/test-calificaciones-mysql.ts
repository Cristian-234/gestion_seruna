import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { setTimeout } from 'node:timers/promises';
import type { NextApiRequest, NextApiResponse } from 'next';
import type { ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { GradebookCourse, GradebookSheet, Mark } from '../src/lib/gradebook';

const name = 'seruna-notas-test-' + randomBytes(6).toString('hex');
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
      const { default: handler } = await import('../pages/api/registro-calificaciones');
      const { createSessionToken } = await import('../src/lib/session');
      const [admins] = await pool.query<RowDataPacket[]>("SELECT id FROM usuarios WHERE rol='admin'");
      async function user(tag: string, role: 'docente' | 'estudiante') {
        const [r] = await pool.execute<ResultSetHeader>(
          "INSERT INTO usuarios (nombre,apellidos,email,password_hash,rol) VALUES (?,'Ficticio',?,'unused',?)",
          [tag, tag.toLowerCase() + '@example.test', role]);
        return r.insertId;
      }
      async function teacher(tag: string) {
        const account = await user(tag, 'docente');
        const [profile] = await pool.execute<ResultSetHeader>(
          "INSERT INTO profesores (id_usuario,dni,nombre,apellido_paterno,apellido_materno) VALUES (?,?,?,'Ficticio','Prueba')",
          [account, tag, tag]);
        return { id: profile.insertId, token: createSessionToken(account) };
      }
      const a = await teacher('TNOTAS1'), b = await teacher('TNOTAS2');
      const [sections] = await pool.query<RowDataPacket[]>("SELECT id FROM grados_secciones WHERE nivel='primaria' AND activo=1 ORDER BY id LIMIT 2");
      const [capabilities] = await pool.query<RowDataPacket[]>(`
        SELECT p.id,p.id_area FROM capacidades_area p JOIN areas_curriculares c ON c.id=p.id_area
        WHERE c.nivel IN ('primaria','ambos','todos') AND c.activo=1 AND p.activo=1 ORDER BY p.id_area,p.orden
      `);
      const cap = capabilities[0], wrongCap = capabilities.find((p) => p.id_area !== cap.id_area)!;
      async function course(section: number, teacher: number) {
        const [r] = await pool.execute<ResultSetHeader>(
          "INSERT INTO cursos (id_area,id_grado_seccion,anio,id_profesor,nombre) VALUES (?,?,2026,?,'Curso ficticio')",
          [cap.id_area, section, teacher]);
        return r.insertId;
      }
      const own = await course(sections[0].id, a.id), other = await course(sections[1].id, b.id);
      async function student(tag: string, section: number, entry: number | null, state: string) {
        const account = await user(tag, 'estudiante');
        const [profile] = await pool.execute<ResultSetHeader>(`
          INSERT INTO estudiantes (id_usuario,dni,nombre,apellido_paterno,apellido_materno,fecha_nacimiento)
          VALUES (?,?,?,'Ficticio','Prueba','2014-01-02')
        `, [account, tag, tag]);
        const [enroll] = await pool.execute<ResultSetHeader>(`
          INSERT INTO matriculas (id_estudiante,id_grado_seccion,anio,tipo_ingreso,fecha_matricula,bimestre_ingreso,estado)
          VALUES (?,?,2026,?,'2026-03-01',?,?)
        `, [profile.insertId, section, entry ? 'traslado_entrada' : 'nuevo', entry, state]);
        return { id: enroll.insertId, token: createSessionToken(account) };
      }
      const enrolled = await student('ENOTAS1', sections[0].id, null, 'activo');
      const transfer = await student('ENOTAS2', sections[0].id, 3, 'activo');
      const withdrawn = await student('ENOTAS3', sections[0].id, null, 'retirado');
      const foreign = await student('ENOTAS4', sections[1].id, null, 'activo');
      async function call(method: string, query = {}, body?: object, token = a.token, route = handler) {
        let code = 200;
        let data: unknown;
        const res = { setHeader() {}, status(status: number) { code = status; return this; },
          json(value: unknown) { data = value; return this; }, send(value: unknown) { data = value; return this; } };
        await route({ method, query, body, cookies: { auth_token: token } } as unknown as NextApiRequest, res as unknown as NextApiResponse);
        return { code, data };
      }
      const params = { curso: own, capacidad: cap.id, bimestre: 1 };
      const query = (sheet: typeof params) => Object.fromEntries(Object.entries(sheet).map(([key, value]) => [key, String(value)]));
      assert.equal((await call('GET', {}, undefined, '')).code, 401);
      assert.equal((await call('GET', {}, undefined, createSessionToken(admins[0].id))).code, 403);
      assert.equal((await call('GET', {}, undefined, enrolled.token)).code, 403);
      const catalog = await call('GET');
      assert.deepEqual((catalog.data as { courses: GradebookCourse[] }).courses.map((c) => c.id), [own]);
      assert.equal((await call('GET', query({ ...params, curso: other }))).code, 404);
      assert.equal((await call('GET', query({ ...params, capacidad: wrongCap.id }))).code, 404);
      const sheet = await call('GET', query(params));
      assert.equal(sheet.code, 200, JSON.stringify(sheet));
      const rows = (sheet.data as GradebookSheet).rows;
      assert.equal(rows.length, 3);
      assert.equal(rows.find((r) => r.matricula === transfer.id)?.editable, false);
      assert.equal(rows.find((r) => r.matricula === enrolled.id)?.editable, true);
      const blank: Mark = { nota: null, conclusion_desc: null };
      const first: Mark = { nota: 'B', conclusion_desc: 'Describe su avance.' };
      const second: Mark = { nota: 'AD', conclusion_desc: 'Describe su avance.' };
      const change = (matricula: number, mark: Mark, anterior: Mark = blank) => ({ matricula, ...mark, anterior });
      const save = (cambios: ReturnType<typeof change>[], form = params, token = a.token) => call('PUT', {}, { ...form, cambios }, token);
      for (const bad of [transfer, withdrawn, foreign]) {
        assert.equal((await save([change(enrolled.id, first), change(bad.id, first)])).code, 409);
      }
      const [empty] = await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS n FROM calificaciones');
      assert.equal(empty[0].n, 0);
      assert.equal((await save([change(enrolled.id, first)], { ...params, bimestre: 5 })).code, 400);
      assert.equal((await save([change(enrolled.id, first)], { ...params, curso: other })).code, 404);
      assert.equal((await save([change(enrolled.id, { ...first, conclusion_desc: null })])).code, 400);
      const initial = await save([change(enrolled.id, first)]);
      assert.equal(initial.code, 200, JSON.stringify(initial));
      assert.equal((await save([change(enrolled.id, second)])).code, 409, 'Conflicto con otra sesión');
      assert.equal((await save([change(transfer.id, first)], { ...params, bimestre: 3 })).code, 200);
      await pool.execute('UPDATE cursos SET id_profesor=? WHERE id=?', [b.id, own]);
      assert.equal((await save([change(enrolled.id, second, first)])).code, 404);
      assert.equal((await save([change(enrolled.id, second, first)], params, b.token)).code, 200);
      assert.equal((await save([change(enrolled.id, { ...second, nota: null }, second)], params, b.token)).code, 200);
      const [history] = await pool.query<RowDataPacket[]>(
        'SELECT nota_anterior,nota_nueva,id_docente FROM historial_calificaciones ORDER BY id');
      assert.deepEqual(history.map((h) => [h.nota_anterior, h.nota_nueva, h.id_docente]), [['B','AD',b.id],['AD',null,b.id]]);
      const term3 = await call('GET', query({ ...params, bimestre: 3 }), undefined, b.token);
      assert.equal((term3.data as GradebookSheet).rows.find((r) => r.matricula === transfer.id)?.nota, 'B');
      await pool.execute('UPDATE anio_escolar_config SET activo=0 WHERE anio=2026');
      const archived = await call('GET', query(params), undefined, b.token);
      assert((archived.data as GradebookSheet).rows.every((r) => !r.editable));
      assert.equal((await save([change(enrolled.id, first, { ...first, nota: null })], params, b.token)).code, 409);
      console.log('OK: permisos, asignación, matrícula y capacidad, bimestres, traslados, guardado atómico, conflictos e historial.');

      const { default: records } = await import('../pages/api/expediente-convivencia');
      const admin = createSessionToken(admins[0].id);
      await pool.execute('UPDATE anio_escolar_config SET activo=1 WHERE anio=2026');
      await pool.execute('UPDATE cursos SET id_profesor=? WHERE id=?', [a.id, own]);
      const record = (method: string, token: string, query = {}, body?: object) => call(method, query, body, token, records);
      const find = (token: string, matricula: number) => record('GET', token, { matricula: String(matricula) });
      const register = (token: string, body: object) => record('POST', token, {}, body);
      assert.equal((await record('GET', '')).code, 401);
      assert.equal((await record('GET', enrolled.token)).code, 403);
      const directory = await record('GET', a.token, { q: 'ENOTAS' });
      assert.equal(directory.code, 200, JSON.stringify(directory));
      assert.deepEqual((directory.data as { students: { id: number }[] }).students.map(({ id }) => id), [enrolled.id, transfer.id, withdrawn.id]);
      assert.equal((await find(a.token, foreign.id)).code, 404);
      const observation = { action: 'observacion', matricula: enrolled.id, tipo: 'academico', bimestre: 2,
        contenido: 'Retroalimentación ficticia', visible_apoderado: true };
      assert.equal((await register(a.token, { ...observation, matricula: transfer.id })).code, 400);
      assert.equal((await register(a.token, { ...observation, matricula: withdrawn.id })).code, 409);
      assert.equal((await register(b.token, observation)).code, 404);
      const notes = await register(a.token, observation);
      assert.equal(notes.code, 201, JSON.stringify(notes));
      assert.equal((await register(admin, { ...observation, contenido: 'Nota interna ficticia', visible_apoderado: false })).code, 201);
      const incident = { action: 'incidencia', matricula: enrolled.id, tipo: 'falta_uniforme', gravedad: 'leve',
        descripcion: 'Incidencia ficticia', fecha: '2026-03-20' };
      assert.equal((await register(a.token, { ...incident, fecha: '2026-01-01' })).code, 400);
      const logged = await register(a.token, incident);
      assert.equal(logged.code, 201, JSON.stringify(logged));
      const incidentId = (logged.data as { id: number }).id;
      const followup = { action: 'seguimiento', id: incidentId, medida: 'Conversación ficticia', seguimiento: 'Revisión ficticia', notificado: true };
      assert.equal((await register(a.token, followup)).code, 403);
      assert.equal((await register(admin, followup)).code, 200);
      assert.equal((await register(admin, followup)).code, 200, 'Repetir conserva la fecha registrada');
      type Detail = import('../src/lib/student-records').StudentRecordDetail;
      const mine = (await find(a.token, enrolled.id)).data as Detail;
      assert.equal(mine.observaciones.length, 1);
      assert.equal(mine.observaciones[0].visible_apoderado, 1);
      assert.equal(mine.incidencias[0].fecha, incident.fecha);
      assert.equal(mine.incidencias[0].descripcion, incident.descripcion);
      assert.equal(mine.incidencias[0].observacion_seguim, followup.seguimiento);
      assert(mine.incidencias[0].fecha_notif_apo);
      const full = (await find(admin, enrolled.id)).data as Detail;
      assert.deepEqual(full.observaciones.map((o) => o.visible_apoderado).sort(), [0, 1]);
      await pool.execute('UPDATE cursos SET id_profesor=? WHERE id=?', [b.id, own]);
      assert.equal((await find(a.token, enrolled.id)).code, 404);
      assert.deepEqual(((await find(b.token, enrolled.id)).data as Detail).observaciones, []);
      assert.equal((await register(admin, { ...followup, notificado: false })).code, 200);
      const corrected = (await find(admin, enrolled.id)).data as Detail;
      assert.equal(corrected.incidencias[0].fecha_notif_apo, null);
      console.log('OK: convivencia, permisos por sección y autor, visibilidad familiar, fecha y seguimiento administrativo.');

      const { default: portal } = await import('../pages/api/portal-apoderado');
      const [account] = await pool.execute<ResultSetHeader>(`
        INSERT INTO usuarios (nombre,apellidos,email,password_hash,rol)
        VALUES ('Tutor','Ficticio','tutor-fase5@example.test','unused','apoderado')
      `);
      const [guardian] = await pool.execute<ResultSetHeader>(`
        INSERT INTO apoderados (id_usuario,dni,nombre,apellido_paterno,apellido_materno)
        VALUES (?,'TUTOR-FICT','Tutor','Ficticio','Prueba')
      `, [account.insertId]);
      const [links] = await pool.query<RowDataPacket[]>('SELECT id,id_estudiante FROM matriculas ORDER BY id');
      const firstChild = links.find((m) => m.id === enrolled.id)!.id_estudiante;
      const secondChild = links.find((m) => m.id === transfer.id)!.id_estudiante;
      await pool.execute(`
        INSERT INTO apoderado_estudiante (id_apoderado,id_estudiante,parentesco,puede_ver_notas,puede_ver_asistencia,puede_ver_pagos,puede_ver_obs)
        VALUES (?,?,'tutor',1,1,1,1),(?,?,'tutor',1,0,0,0)
      `, [guardian.insertId, firstChild, guardian.insertId, secondChild]);
      await pool.execute(`
        INSERT INTO calificaciones (id_matricula,id_capacidad,bimestre,nota,conclusion_desc,observacion_interna)
        VALUES (?,?,2,'A','Avance ficticio','Comentario interno ficticio')
      `, [enrolled.id, cap.id]);
      await pool.execute(`
        INSERT INTO registros_asistencia (id_estudiante,fecha,tipo,hora_marcacion,estado,observacion)
        VALUES (?,'2026-03-05','entrada','2026-03-05 08:00:00','presente','Dato reservado'),
          (?,'2026-02-01','entrada','2026-02-01 08:00:00','presente',NULL)
      `, [firstChild, firstChild]);
      const [fee] = await pool.execute<ResultSetHeader>(`
        INSERT INTO cuotas_estudiante (id_matricula,tipo_cuota,mes,anio,monto_original,fecha_vencimiento)
        VALUES (?,'pension',3,2026,200,'2026-03-10')
      `, [enrolled.id]);
      await pool.execute("CALL sp_registrar_pago_estudiante(?,40,'efectivo',?,'OPERACION-INTERNA')", [fee.insertId, admins[0].id]);
      const guardianToken = createSessionToken(account.insertId);
      const family = (query = {}, token = guardianToken, method = 'GET') => call(method, query, undefined, token, portal);
      const see = (id: number, modulo: string, extra = {}) => family({ matricula: String(id), modulo, ...extra });
      assert.equal((await family({}, '')).code, 401);
      assert.equal((await family({}, admin)).code, 403);
      assert.equal((await family({}, enrolled.token)).code, 403);
      assert.equal((await family({}, guardianToken, 'POST')).code, 405);
      const household = await family();
      assert.equal(household.code, 200, JSON.stringify(household));
      const children = (household.data as { estudiantes: import('../src/lib/guardian-portal').LinkedStudent[] }).estudiantes;
      assert.equal(children.length, 2);
      assert(children.find((c) => c.id === firstChild)?.permisos.pagos);
      assert.equal(children.find((c) => c.id === secondChild)?.permisos.pagos, false);
      for (const feature of ['notas','asistencia','pagos','observaciones']) assert.equal((await see(foreign.id, feature)).code, 403);
      assert.equal((await see(transfer.id, 'incidencias')).code, 400);
      type Modules = import('../src/lib/guardian-portal').GuardianModules;
      const grades = await see(enrolled.id, 'notas');
      assert.equal(grades.code, 200, JSON.stringify(grades));
      assert.deepEqual((grades.data as Modules['notas']).notas.map((g) => g.nota), ['A']);
      assert(!JSON.stringify(grades.data).includes('Comentario interno'));
      assert.equal((await see(transfer.id, 'notas')).code, 200);
      const attendance = await see(enrolled.id, 'asistencia', { mes: '3' });
      assert.equal(attendance.code, 200, JSON.stringify(attendance));
      assert.deepEqual((attendance.data as Modules['asistencia']).asistencia.map((a) => a.fecha), ['2026-03-05']);
      assert(!JSON.stringify(attendance.data).includes('reservado'));
      assert.deepEqual((await see(enrolled.id, 'asistencia', { mes: '2' })).data, { asistencia: [] });
      const payments = await see(enrolled.id, 'pagos');
      assert.equal(payments.code, 200, JSON.stringify(payments));
      const accountState = payments.data as Modules['pagos'];
      assert.equal(Number(accountState.cuotas[0].saldo), 160);
      assert.equal(accountState.cuotas[0].fecha_vencimiento, '2026-03-31');
      assert.equal(Number(accountState.pagos[0].monto_pagado), 40);
      assert(!JSON.stringify(payments.data).includes('OPERACION-INTERNA'));
      const shared = await see(enrolled.id, 'observaciones');
      assert.equal(shared.code, 200, JSON.stringify(shared));
      assert.deepEqual((shared.data as Modules['observaciones']).observaciones.map((o) => o.contenido), ['Retroalimentación ficticia']);
      for (const feature of ['asistencia','pagos','observaciones']) assert.equal((await see(transfer.id, feature)).code, 403);

      const { default: noticeHandler } = await import('../pages/api/apoderado/notificaciones');
      type Inbox = import('../src/lib/guardian-notices').GuardianInbox;
      const listNotices = (token = guardianToken) => call('GET', {}, undefined, token, noticeHandler);
      const markNotice = (id: string, token = guardianToken) => call('POST', {}, { id }, token, noticeHandler);
      const [absences] = await pool.execute<ResultSetHeader>(`
        INSERT INTO registros_asistencia (id_estudiante,fecha,tipo,estado)
        VALUES (?,DATE(UTC_TIMESTAMP()-INTERVAL 5 HOUR),'clase','ausente'),
               (?,DATE(UTC_TIMESTAMP()-INTERVAL 5 HOUR),'clase','ausente')
      `, [firstChild, secondChild]);
      const [privateNotice] = await pool.execute<ResultSetHeader>(`
        INSERT INTO observaciones_estudiantes (id_matricula,contenido,visible_apoderado)
        VALUES (?,'Observacion no autorizada del segundo',1)
      `, [transfer.id]);
      await pool.execute(`INSERT INTO notificaciones (id_usuario,tipo,titulo,mensaje,url_accion)
        VALUES (?,'pago_vencido','Aviso anterior','DETALLE PRIVADO LEGADO','/apoderado/pagos')`, [account.insertId]);
      assert.equal((await listNotices('')).code, 401);
      assert.equal((await listNotices(admin)).code, 403);
      const feed = await listNotices();
      assert.equal(feed.code, 200, JSON.stringify(feed));
      const inbox = feed.data as Inbox;
      assert.deepEqual([...new Set(inbox.notificaciones.map((n) => n.modulo))].sort(), ['asistencia','notas','observaciones','pagos']);
      assert.equal(inbox.notificaciones.filter((n) => n.modulo === 'pagos').length, 1);
      assert.equal(inbox.notificaciones.filter((n) => n.modulo === 'observaciones').length, 1);
      assert.deepEqual(inbox.notificaciones.filter((n) => n.matricula === transfer.id).map((n) => n.modulo), ['notas']);
      assert.equal(inbox.sinLeer, inbox.notificaciones.length);
      assert(!JSON.stringify(inbox).includes('DETALLE PRIVADO LEGADO'));
      assert.equal((await markNotice(`o:${transfer.id}:${privateNotice.insertId}`)).code, 404);
      assert.equal((await markNotice('invalid-id')).code, 400);
      const absenceKey = `a:${enrolled.id}:${absences.insertId}`;
      for (const read of await Promise.all([markNotice(absenceKey), markNotice(absenceKey)])) {
        assert.equal(read.code, 200, JSON.stringify(read));
        assert.equal((read.data as Inbox).sinLeer, inbox.sinLeer - 1);
      }
      const [receipts] = await pool.execute<RowDataPacket[]>(`
        SELECT COUNT(*) AS total FROM notificaciones WHERE id_usuario=? AND tipo='asistencia_ausente' AND leida=1 AND fecha_lectura IS NOT NULL
      `, [account.insertId]);
      assert.equal(receipts[0].total, 1);
      await pool.execute("UPDATE registros_asistencia SET estado='justificado' WHERE id=?", [absences.insertId]);
      assert.equal((await markNotice(absenceKey)).code, 404);
      await pool.execute('UPDATE apoderado_estudiante SET puede_ver_pagos=0 WHERE id_apoderado=? AND id_estudiante=?', [guardian.insertId, firstChild]);
      assert.equal((await see(enrolled.id, 'pagos')).code, 403);
      assert.equal((await see(enrolled.id, 'notas')).code, 200);
      assert(!( (await listNotices()).data as Inbox).notificaciones.some((n) => n.modulo === 'pagos'));
      await pool.execute('UPDATE apoderado_estudiante SET activo=0 WHERE id_apoderado=? AND id_estudiante=?', [guardian.insertId, firstChild]);
      assert.equal((await see(enrolled.id, 'notas')).code, 403);
      assert(((await listNotices()).data as Inbox).notificaciones.every((n) => n.matricula === transfer.id));
      await pool.execute('UPDATE usuarios SET activo=0 WHERE id=?', [account.insertId]);
      assert.equal((await family()).code, 401);
      console.log('OK: portal familiar multihijo, permisos por módulo, datos privados omitidos, saldo, asistencia y revocación.');
      console.log('OK: avisos familiares, permisos por origen, mora consolidada, lectura concurrente y revocacion.');

      const { default: dashboard } = await import('../pages/api/admin/dashboard-kpi');
      const kpis = (query = {}, token = admin) => call('GET', query, undefined, token, dashboard);
      await pool.execute("UPDATE pagos_estudiantes SET fecha_pago='2026-04-03 10:00:00' WHERE id_cuota=?", [fee.insertId]);
      await pool.execute("UPDATE cuotas_estudiante SET es_vencida=1 WHERE id=?", [fee.insertId]);
      assert.equal((await kpis({}, '')).code, 401);
      assert.equal((await kpis({}, guardianToken)).code, 401);
      assert.equal((await kpis({}, a.token)).code, 403);
      assert.equal((await kpis({ mes: '0' })).code, 400);
      assert.equal((await kpis({ anio: '2024' })).code, 404);
      const overview = await kpis({ anio: '2026', nivel: 'primaria', mes: '3', bimestre: '2' });
      assert.equal(overview.code, 200, JSON.stringify(overview));
      const stats = overview.data as import('../src/lib/admin-dashboard').DashboardData;
      assert.deepEqual(stats.matricula, { total: 4, activas: 3, nuevas: 3, traslados: 1, salidas: 1, concluidas: 0 });
      assert.equal(stats.secciones.reduce((sum, row) => sum + row.ocupadas, 0), 3);
      assert.deepEqual(stats.cobros.pension, { programado: 20000, abonado: 4000, saldo: 16000 });
      assert.deepEqual(stats.cobros.serie.slice(2, 4), [{ mes: 3, centimos: 0 }, { mes: 4, centimos: 4000 }]);
      const overdue = stats.fechaCorte > '2026-03-31';
      assert.deepEqual(stats.morosidad, { estudiantes: +overdue, cuotas: +overdue, saldo: overdue ? 16000 : 0 });
      assert.deepEqual(stats.rendimiento.map(({ a, b, c, ad }) => ({ a, b, c, ad })), [{ a: 1, b: 0, c: 0, ad: 0 }]);
      console.log('OK: indicadores de matricula, ocupacion, caja, pension, mora efectiva y notas por bimestre.');

      const { default: reports } = await import('../pages/api/reportes/academicos');
      const rosterQuery = { tipo: 'matricula', anio: '2026', nivel: 'primaria' };
      const gradesQuery = { tipo: 'calificaciones', anio: '2026', nivel: 'primaria', seccion: String(sections[0].id), bimestre: '2' };
      const report = (method: string, query = {}, body?: object, token = admin) => call(method, query, body, token, reports);
      assert.equal((await report('GET', {}, undefined, a.token)).code, 403);
      assert.equal((await report('GET', { ...gradesQuery, nivel: 'secundaria' })).code, 404);
      const gradePreview = await report('GET', gradesQuery);
      assert.equal(gradePreview.code, 200, JSON.stringify(gradePreview));
      const preview = gradePreview.data as import('../src/lib/academic-reports').ReportPreview;
      assert.equal(preview.total, 1);
      assert.equal(preview.filas[0][5], 'A');
      assert(!JSON.stringify(preview).includes('Comentario interno'));
      const [[before]] = await pool.query<RowDataPacket[]>('SELECT COUNT(*) AS total FROM documentos_generados');
      assert.equal(before.total, 0);
      for (const [query, kind] of [[rosterQuery, 'otro'], [gradesQuery, 'reporte_notas']] as const) {
        for (const [format, signature] of [['pdf','%PDF-'],['excel','PK']] as const) {
          const file = await report('POST', {}, { ...query, formato: format });
          assert.equal(file.code, 200, !Buffer.isBuffer(file.data) ? JSON.stringify(file.data) : undefined);
          assert(Buffer.isBuffer(file.data) && file.data.subarray(0, signature.length).toString() === signature);
        }
        const [[count]] = await pool.execute<RowDataPacket[]>(
          'SELECT COUNT(*) AS total FROM documentos_generados WHERE tipo_doc=? AND id_usuario=? AND url_archivo IS NULL',
          [kind, admins[0].id]);
        assert.equal(count.total, 2);
      }
      console.log('OK: reportes de matricula y notas en PDF/XLSX, permisos, filtros y auditoria.');

      const attendanceQuery = { tipo: 'asistencia', anio: '2026', nivel: 'primaria', desde: '2026-03-05', hasta: '2026-03-05' };
      const day = await report('GET', attendanceQuery);
      assert.equal(day.code, 200, JSON.stringify(day));
      const dayPreview = day.data as import('../src/lib/academic-reports').ReportPreview;
      assert.equal(dayPreview.total, 1);
      assert.deepEqual(dayPreview.filas[0].slice(3, 7), ['2026-03-05', 'Entrada', '08:00', 'Presente']);
      assert(!JSON.stringify(dayPreview).includes('Dato reservado'));
      assert.equal((await report('GET', { ...attendanceQuery, grupo: 'docentes' })).code, 400);
      assert.equal((await report('GET', { ...attendanceQuery, desde: '2026-03-06' })).code, 400);
      const cashQuery = { tipo: 'pagos', anio: '2026', desde: '2026-04-03', hasta: '2026-04-03' };
      await pool.execute(`
        INSERT INTO pagos_estudiantes (id_cuota,recibo_numero,fecha_pago,monto_pagado,anulado,numero_operacion)
        VALUES (?,'QA-REPORTE-ANULADO','2026-04-03 23:59:59',10,1,'OPERACION-INTERNA-QA')
      `, [fee.insertId]);
      const cash = await report('GET', cashQuery);
      assert.equal(cash.code, 200, JSON.stringify(cash));
      const cashPreview = cash.data as import('../src/lib/academic-reports').ReportPreview;
      assert.equal(cashPreview.total, 2);
      assert.deepEqual(cashPreview.filas.map((row) => row.slice(7)), [[40, 'Vigente'], [10, 'Anulado']]);
      assert.match(cashPreview.resumen ?? '', /Cobrado neto:.*40\.00/);
      assert(!JSON.stringify(cashPreview).includes('OPERACION-INTERNA'));
      for (const [query, kind] of [[attendanceQuery, 'reporte_asistencia'], [cashQuery, 'reporte_pagos']] as const) {
        const file = await report('POST', {}, { ...query, formato: 'excel' });
        assert.equal(file.code, 200, !Buffer.isBuffer(file.data) ? JSON.stringify(file.data) : undefined);
        const [[count]] = await pool.execute<RowDataPacket[]>('SELECT COUNT(*) AS total FROM documentos_generados WHERE tipo_doc=?', [kind]);
        assert.equal(count.total, 1);
      }
      console.log('OK: reportes operativos por rango, horas, privacidad, neto de pagos y auditoria.');

      const { default: documents } = await import('../pages/api/reportes/documentos');
      const doc = (method: string, query = {}, body?: object, token = admin) => call(method, query, body, token, documents);
      assert.equal((await doc('GET', { matricula: String(enrolled.id) }, undefined, a.token)).code, 403);
      const foundDocs = await doc('GET', { anio: '2026', q: 'ENOTAS1' });
      assert.equal(foundDocs.code, 200, JSON.stringify(foundDocs));
      assert.equal((foundDocs.data as { matriculas: { id: number }[] }).matriculas[0].id, enrolled.id);
      const selection = await doc('GET', { matricula: String(enrolled.id) });
      assert.equal(selection.code, 200, JSON.stringify(selection));
      assert.deepEqual((selection.data as import('../src/lib/student-documents').DocumentSelection).bimestres, [{ bimestre: 2, notas: 1 }]);
      assert.equal((await doc('POST', {}, { tipo: 'boleta_notas', matricula: enrolled.id, bimestre: 4 })).code, 422);
      for (const [type, mat] of [['boleta_notas', enrolled.id], ['certificado_matricula', withdrawn.id]] as const) {
        const file = await doc('POST', {}, { tipo: type, matricula: mat, ...(type === 'boleta_notas' && { bimestre: 2 }) });
        assert.equal(file.code, 200, !Buffer.isBuffer(file.data) ? JSON.stringify(file.data) : undefined);
        assert(Buffer.isBuffer(file.data) && file.data.subarray(0, 5).toString() === '%PDF-');
        assert(file.data.includes(Buffer.from('/Subtype /Image')));
        const [[count]] = await pool.execute<RowDataPacket[]>('SELECT COUNT(*) AS total FROM documentos_generados WHERE tipo_doc=? AND url_archivo IS NULL',
          [type]);
        assert.equal(count.total, 1);
      }
      console.log('OK: boleta y constancia individuales, membrete, periodos, permisos y emisiones.');
    } finally { await pool.end(); }
  } finally { docker(['stop', name]); }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
