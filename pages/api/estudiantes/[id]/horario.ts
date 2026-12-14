import type { NextApiRequest, NextApiResponse } from 'next';
import { personalWeeklySchedule } from '@/lib/personal-weekly-schedule';

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  return personalWeeklySchedule(req, res, 'estudiante');
}
