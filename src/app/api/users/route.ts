import bcrypt from 'bcryptjs';
import { prisma } from '@/lib/prisma';
import { authed, badRequest, body } from '@/lib/http';
import { pick } from '@/lib/fields';
import { userSpec } from '@/lib/specs';
import { toSessionUser } from '@/lib/auth';
import { audit } from '@/lib/audit';

const include = { department: { select: { title: true } } } as const;

export const GET = authed(['admin'], async () => {
  const users = await prisma.user.findMany({ include, orderBy: [{ role: 'asc' }, { name: 'asc' }] });
  return { items: users.map((u) => ({ ...toSessionUser(u), active: u.active, createdAt: u.createdAt })), total: users.length };
});

/** Create a staff account — admins only */
export const POST = authed(['admin'], async (req, { user: actor }) => {
  const raw = await body(req);
  const data = pick(raw, userSpec);
  const password = String(raw.password || '');
  if (password.length < 6) throw badRequest('The password must be at least 6 characters');
  if (data.role === 'department' && !data.departmentId) throw badRequest('Choose the department this account collects fees for');
  if (data.role === 'teacher' && !data.staffId) throw badRequest('Link the teacher account to a staff record');

  const user = await prisma.user.create({
    data: {
      name: String(data.name),
      email: String(data.email).toLowerCase(),
      role: (data.role as 'editor') || 'editor',
      departmentId: (data.departmentId as string | null) ?? null,
      staffId: (data.staffId as string | null) ?? null,
      password: await bcrypt.hash(password, 10),
    },
    include,
  });
  await audit({ user: actor, req, action: 'create', entity: 'user', entityId: user.id, summary: `Created ${user.role} account ${user.email} (${user.name})` });
  return toSessionUser(user);
});
