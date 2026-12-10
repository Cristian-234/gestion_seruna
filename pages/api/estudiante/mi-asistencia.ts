import type { NextApiRequest, NextApiResponse } from 'next';
import { personalQrAttendance } from '@/lib/personal-qr-attendance';

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  return personalQrAttendance(req, res, 'estudiante');
}
