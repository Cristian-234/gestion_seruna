import { notFound } from 'next/navigation';
import { CourseTasks } from '@/components/teacher/CourseTasks';
import { parseStudentCourseId } from '@/lib/student-course-detail';

export default async function TeacherCourseTasksPage({ params, searchParams }: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tarea?: string | string[]; entrega?: string | string[] }>;
}) {
  const id = parseStudentCourseId((await params).id);
  if (id === null) notFound();
  const query = await searchParams;
  const task = parseStudentCourseId(query.tarea);
  const delivery = parseStudentCourseId(query.entrega);
  return <CourseTasks key={`${id}:${task}:${delivery}`} course={id}
    initialSelection={task && delivery ? { task, delivery } : undefined} />;
}
