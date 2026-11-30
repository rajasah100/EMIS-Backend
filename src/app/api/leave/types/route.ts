import { prisma } from '@/lib/prisma';
import { authed, body } from '@/lib/http';
import { pick } from '@/lib/fields';
import { leaveTypeSpec } from '@/lib/specs';

export const GET = authed('any', async () => {
  const items = await prisma.leaveType.findMany({ orderBy: [{ order: 'asc' }, { name: 'asc' }] });
  return { items, total: items.length };
});

export const POST = authed(['admin', 'emis'], async (req) => {
  const data = pick(await body(req), leaveTypeSpec) as { name: string };
  return prisma.leaveType.create({ data });
});
