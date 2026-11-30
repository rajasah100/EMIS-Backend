import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { ApiError, authed, badRequest, body } from '@/lib/http';
import { audit } from '@/lib/audit';

export const PUT = authed('any', async (req, { user }) => {
  const { current, next } = await body<{ current?: string; next?: string }>(req);
  if (!next || next.length < 6) throw badRequest('The new password must be at least 6 characters');
  const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  if (!(await bcrypt.compare(current || '', row.password))) throw new ApiError(401, 'Current password is incorrect');
  await prisma.user.update({ where: { id: user.id }, data: { password: await bcrypt.hash(next, 10) } });
  await audit({ user, req, action: 'password', entity: 'user', entityId: user.id, summary: `${user.name} changed their own password` });
  return { ok: true };
});
