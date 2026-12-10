import type { NextApiRequest, NextApiResponse } from 'next';
import { readStudentCourseContent } from '@/lib/student-course-detail';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  return readStudentCourseContent(req, res, 'anuncios');
}
