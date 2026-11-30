import { prisma } from '@/lib/prisma';
import { authed, body, forbidden, notFound } from '@/lib/http';
import { pick } from '@/lib/fields';
import { feeHeadSpec } from '@/lib/specs';
import type { SessionUser } from '@/shared/types';

async function ownHead(user: SessionUser, id: string) {
  const head = await prisma.feeHead.findUnique({ where: { id } });
  if (!head) throw notFound('Fee heading not found');
  if (user.role === 'department' && head.departmentId !== user.departmentId) throw forbidden();
  return head;
}

export const PUT = authed(['admin', 'department'], async (req, { params, user }) => {
  await ownHead(user, params.id);
  const data = pick(await body(req), feeHeadSpec, true);
  if (user.role === 'department') delete data.departmentId;
  return prisma.feeHead.update({ where: { id: params.id }, data });
});

export const DELETE = authed(['admin', 'department'], async (_req, { params, user }) => {
  await ownHead(user, params.id);
  await prisma.feeHead.delete({ where: { id: params.id } });
  return { ok: true };
});
