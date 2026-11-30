import { authed, query } from '@/lib/http';
import { buildReport } from '@/lib/reports';

/** GET /api/reports/:kind — always { title, columns, rows, note } */
export const GET = authed('any', async (req, { params, user }) => buildReport(params.kind, user, query(req)));
