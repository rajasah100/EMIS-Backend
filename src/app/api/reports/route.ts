import { authed } from '@/lib/http';
import { REPORTS } from '@/lib/reports';

/** The reports this account may run */
export const GET = authed('any', async (_req, { user }) => ({
  items: Object.entries(REPORTS)
    .filter(([, r]) => r.roles.includes(user.role))
    .map(([kind, r]) => ({ kind, title: r.title })),
}));
