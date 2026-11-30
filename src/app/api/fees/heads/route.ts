import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { authed, body } from '@/lib/http';
import { pick } from '@/lib/fields';
import { feeHeadSpec } from '@/lib/specs';

const ROLES = ['admin', 'department'] as const;

/** Department desks see their own headings plus campus-wide ones (no department) */
export const GET = authed([...ROLES], async (_req, { user }) => {
  const where: Prisma.FeeHeadWhereInput = { published: true };
  if (user.role === 'department') where.OR = [{ departmentId: user.departmentId }, { departmentId: null }];
  const items = await prisma.feeHead.findMany({ where, orderBy: [{ order: 'asc' }, { title: 'asc' }] });
  return { items, total: items.length };
});

export const POST = authed([...ROLES], async (req, { user }) => {
  const data = pick(await body(req), feeHeadSpec);
  if (user.role === 'department') data.departmentId = user.departmentId;
  return prisma.feeHead.create({ data: data as Prisma.FeeHeadUncheckedCreateInput });
});
