import { authed } from '@/lib/http';

export const GET = authed('any', async (_req, { user }) => user);
