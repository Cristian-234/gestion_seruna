import assert from 'node:assert/strict';
import type { NextApiRequest, NextApiResponse } from 'next';

const retiredRoutes = [
  'permisos/index.ts',
  'estudiantes/index.ts',
  'estudiantes/[id].ts',
  'estudiantes/comentarios-estudiantes.ts',
  'estudiantes/[id]/asistencia.ts',
  'estudiantes/[id]/eventos.ts',
  'estudiantes/[id]/inscripciones.ts',
  'estudiantes/[id]/notificaciones.ts',
  'estudiantes/[id]/promedio.ts',
  'estudiantes/[id]/tareas.ts',
  'maestros/index.ts',
  'maestros/[id].ts',
  'maestros/[id]/cursos.ts',
  'maestros/calificaciones.ts',
  'maestros/tareas.ts',
  'maestros/silabo.ts',
  'maestros/silabo-subir.ts',
  'asistencia/index.ts',
  'asistencia/cursos.ts',
  'asistencia/estadisticas.ts',
  'asistencia/estudiantes.ts',
  'asistencia/opciones-filtros.ts',
  'asistencia/report.ts',
  'calificaciones/estudiantes.ts',
  'calificaciones/materias.ts',
  'calificaciones/opciones-filtros.ts',
  'calificaciones/reportes-clase.ts',
  'horarios/[id].ts',
  'horarios/index.ts',
  'cursos/[id].ts',
  'cursos/[id]/estudiantes.ts',
  'cursos/index.ts',
  'entregas/index.ts',
  'clases/index.ts',
  'asignaturas/index.ts',
  'configuracion/index.ts',
  'programas-estudio/index.ts',
  'programas-estudio/[id].ts',
  'retroalimentacion/index.ts',
  'retroalimentacion/estudiantes-filtrados.ts',
  'retroalimentacion/estudiante/[id].ts',
];

const redirects = {
  'teacher/grades': '/teacher/courses',
  'teacher/grades/[taskId]': '/teacher/courses',
  'teacher/qualifications': '/teacher/registro-calificaciones',
  'teacher/teachers': '/teacher/dashboard',
  'teacher/settings': '/teacher/dashboard',
  'student/settings': '/student/dashboard',
  'admin/students': '/admin/fichas',
  'admin/students/new': '/admin/fichas',
  'admin/students/[id]': '/admin/fichas',
  'admin/teachers': '/admin/docentes',
  'admin/enrollment': '/admin/matriculas',
  'admin/courses': '/admin/academico',
  'admin/courses/new': '/admin/academico',
  'admin/courses/[id]': '/admin/academico',
  'admin/course-assignment': '/admin/academico',
  'admin/curriculum': '/admin/academico',
  'admin/subjects': '/admin/academico',
  'admin/attendance': '/admin/asistencia-qr',
  'admin/calendar': '/admin/academico',
  'admin/id-card': '/admin/asistencia-qr',
  'admin/qualifications': '/admin/reportes',
  'admin/grades': '/admin/reportes',
};

async function main() {
  for (const route of retiredRoutes) {
    const handler = (await import(`../pages/api/${route}`)).default;
    for (const method of ['GET', 'POST', 'PUT', 'PATCH', 'DELETE']) {
      let code = 0;
      const headers = new Map<string, string>();
      const response = {
        status(status: number) { code = status; return this; },
        setHeader(name: string, value: string) { headers.set(name, value); },
        json(body: { error?: string }) { assert.match(body.error ?? '', /ruta fue retirada/); },
      };
      await handler({ method, cookies: {} } as NextApiRequest, response as unknown as NextApiResponse);
      assert.equal(code, 410, `${method} /api/${route}`);
      assert.equal(headers.get('Cache-Control'), 'no-store');
    }
  }
  for (const [route, dest] of Object.entries(redirects)) {
    const page = (await import(`../src/app/${route}/page.tsx`)).default;
    assert.throws(page, (error: { digest?: string }) => error.digest?.split(';')[2] === dest);
  }
  console.log(`OK: ${retiredRoutes.length} API retiradas y ${Object.keys(redirects).length} redirecciones a módulos vigentes.`);
}

main().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
