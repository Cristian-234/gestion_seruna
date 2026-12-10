import type { NextApiRequest, NextApiResponse } from 'next';
import { readStudentOverview, studentCourses } from '@/lib/student-overview';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  await readStudentOverview(req, res, studentCourses, { allowAdmin: true });
}
