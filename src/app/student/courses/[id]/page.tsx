import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { cookies } from 'next/headers';
import { ArrowLeft, BookOpen, ClipboardList, Megaphone } from 'lucide-react';
import { PageTitle } from '@/components/common/PageTitle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { getConnection } from '@/lib/db';
import { getSessionUser } from '@/lib/session';
import { areaLevels } from '@/lib/academico';
import { formatCourseDeadline, formatTaskPoints, submissionLabels } from '@/lib/course-work';
import { TaskSubmission } from '@/components/student/TaskSubmission';
import { parseStudentCourseId, studentCourseAnnouncements, studentCourseDetail, studentCourseTasks } from '@/lib/student-course-detail';

const dateOnly = new Intl.DateTimeFormat('es-PE', { dateStyle: 'medium', timeZone: 'UTC' });

async function getCourseData(courseId: number) {
  const cookie = (await cookies()).get('auth_token')?.value;
  if (!cookie) redirect('/login');
  const conn = await getConnection();
  try {
    const user = await getSessionUser(conn, { cookies: { auth_token: cookie } });
    if (!user) redirect('/login');
    if (user.rol !== 'estudiante' || user.profile_id === null) notFound();
    const course = await studentCourseDetail(conn, user.profile_id, courseId);
    if (!course) notFound();
    const announcements = await studentCourseAnnouncements(conn, user.profile_id, courseId);
    const tasks = await studentCourseTasks(conn, user.profile_id, courseId);
    return { course, announcements, tasks };
  } finally { conn.release(); }
}

export default async function CourseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const id = parseStudentCourseId((await params).id);
  if (id === null) notFound();
  const { course, announcements, tasks } = await getCourseData(id);
  return <div className="mx-auto max-w-6xl space-y-6">
    <PageTitle title={course.nombre} icon={BookOpen}>
      <Button asChild variant="outline"><Link href="/student/courses"><ArrowLeft className="mr-2 h-4 w-4" /> Mis cursos</Link></Button>
    </PageTitle>
    <section aria-label="Datos del curso" className="space-y-4 border-y py-4">
      <dl className="grid gap-3 sm:grid-cols-3">
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">Área curricular</dt>
          <dd className="break-words text-sm font-medium">{course.area} · {course.codigo_siagie}</dd>
        </div>
        <div>
          <dt className="text-xs text-muted-foreground">Grado y sección</dt>
          <dd className="text-sm font-medium">{course.grado}.° {course.seccion} · {areaLevels[course.nivel]} · {course.anio}</dd>
        </div>
        <div className="min-w-0">
          <dt className="text-xs text-muted-foreground">Docente titular</dt>
          <dd className="break-words text-sm font-medium">{course.docente ?? 'Sin docente asignado'}</dd>
        </div>
      </dl>
      {course.descripcion && <p className="whitespace-pre-wrap break-words text-sm">{course.descripcion}</p>}
    </section>
    <div className="grid gap-6 lg:grid-cols-2">
      <section aria-labelledby="course-announcements" className="min-w-0 space-y-3">
        <h2 id="course-announcements" className="flex items-center gap-2 text-lg font-semibold">
          <Megaphone className="h-4 w-4 text-primary" aria-hidden="true" /> Avisos del curso
        </h2>
        {announcements.length ? <ul className="divide-y border-y">
          {announcements.map((item) => <li key={item.id} className="space-y-1 py-3">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h3 className="min-w-0 break-words text-sm font-semibold">{item.titulo}</h3>
              {item.fecha && <time dateTime={item.fecha} className="text-xs text-muted-foreground">{dateOnly.format(new Date(item.fecha + 'T00:00:00Z'))}</time>}
            </div>
            <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{item.contenido}</p>
          </li>)}
        </ul> : <p className="border-y py-4 text-sm text-muted-foreground">No hay avisos para este curso.</p>}
      </section>
      <section aria-labelledby="course-tasks" className="min-w-0 space-y-3">
        <h2 id="course-tasks" className="flex items-center gap-2 text-lg font-semibold">
          <ClipboardList className="h-4 w-4 text-primary" aria-hidden="true" /> Tareas
        </h2>
        {tasks.length ? <ul className="divide-y border-y">
          {tasks.map((task) => <li key={task.id} id={`tarea-${task.id}`} className="scroll-mt-20 space-y-1 py-3 target:bg-muted/50">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <h3 className="min-w-0 flex-1 break-words text-sm font-semibold">{task.titulo}</h3>
              <div className="flex flex-wrap gap-1">
                <Badge variant={task.estado === 'pendiente' ? 'outline' : 'secondary'}>{submissionLabels[task.estado]}</Badge>
                {!task.activo && <Badge variant="outline">Tarea desactivada</Badge>}
                {task.estado === 'calificado' && !!task.fue_tardia && <Badge variant="outline">Entrega tardía</Badge>}
              </div>
            </div>
            <p className="text-xs text-muted-foreground">Entrega: <time dateTime={task.fecha_entrega}>{formatCourseDeadline(task.fecha_entrega)}</time> (Lima)</p>
            {task.descripcion && <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{task.descripcion}</p>}
            {task.estado === 'calificado' && <dl className="space-y-2 border-l-2 border-primary/30 pl-3 text-sm">
              {task.puntos_obtenidos !== null && <div>
                <dt className="text-xs text-muted-foreground">Puntaje de la tarea</dt>
                <dd className="font-semibold tabular-nums">{formatTaskPoints(task.puntos_obtenidos)} / {formatTaskPoints(task.max_puntos)} puntos</dd>
              </div>}
              {task.retroaliment && <div>
                <dt className="text-xs text-muted-foreground">Retroalimentación del docente</dt>
                <dd className="whitespace-pre-wrap break-words">{task.retroaliment}</dd>
              </div>}
            </dl>}
            <TaskSubmission course={id} task={task} />
          </li>)}
        </ul> : <p className="border-y py-4 text-sm text-muted-foreground">No hay tareas para este curso.</p>}
      </section>
    </div>
  </div>;
}
