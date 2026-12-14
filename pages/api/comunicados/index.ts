import type { NextApiRequest, NextApiResponse } from 'next';
import { manageInstitutionalNotices } from '@/lib/institutional-notice-api';

export default function handler(req: NextApiRequest, res: NextApiResponse) {
  return manageInstitutionalNotices(req, res, false);
}
