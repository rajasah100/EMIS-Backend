import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { authed, badRequest, body } from '@/lib/http';
import { pick } from '@/lib/fields';
import { userSpec } from '@/lib/specs';
import { toSessionUser } from '@/lib/auth';
import { audit, diff } from '@/lib/audit';

/** Edit an account; send `password` to reset it */
export const PUT = authed(['admin'], async (req, { params, user }) => {
  const raw = await body(req);
  const data = pick(raw, userSpec, true);
  if (typeof data.email === 'string') data.email = data.email.toLowerCase();
  if (raw.password) {
    if (String(raw.password).length < 6) throw badRequest('The password must be at least 6 characters');
    data.password = await bcrypt.hash(String(raw.password), 10);
  }
  if (params.id === user.id && (data.role && data.role !== 'admin' || data.active === false)) {
    throw badRequest('You cannot remove your own admin access');
  }
  const before = await prisma.user.findUnique({ where: { id: params.id } });
  const updated = await prisma.user.update({
    where: { id: params.id },
    data,
    include: { department: { select: { title: true } } },
  });
  await audit({
    user, req, action: 'update', entity: 'user', entityId: updated.id,
    summary: `Edited account ${updated.email}${raw.password ? ' (password reset)' : ''}`, changes: diff(before, data),
  });
  return { ...toSessionUser(updated), active: updated.active };
});

export const DELETE = authed(['admin'], async (req, { params, user }) => {
  if (params.id === user.id) throw badRequest('You cannot delete your own account');
  const gone = await prisma.user.delete({ where: { id: params.id } });
  await audit({ user, req, action: 'delete', entity: 'user', entityId: gone.id, summary: `Deleted ${gone.role} account ${gone.email} (${gone.name})` });
  return { ok: true };
});
