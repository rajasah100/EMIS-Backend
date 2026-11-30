import bcrypt from 'bcryptjs';
import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { ApiError, badRequest, body, clientIp, open, serialize } from '@/lib/http';
import { setSessionCookie, signToken, toSessionUser } from '@/lib/auth';
import { rateLimit } from '@/lib/rateLimit';
import { audit } from '@/lib/audit';

export const POST = open(async (req) => {
  const { email, password } = await body<{ email?: string; password?: string }>(req);
  if (!email || !password) throw badRequest('Email and password are required');
  rateLimit(`login:${clientIp(req)}`, 10, 15 * 60 * 1000, 'Too many attempts — try again in 15 minutes');

  const user = await prisma.user.findUnique({
    where: { email: String(email).toLowerCase().trim() },
    include: { department: { select: { title: true } } },
  });
  if (!user || !user.active || !(await bcrypt.compare(String(password), user.password))) {
    await audit({
      user: user ? { id: user.id, name: user.name, role: user.role } : null, req, action: 'login_failed', entity: 'user',
      entityId: user?.id, summary: `Failed login for ${String(email).toLowerCase().trim()}${user && !user.active ? ' (account disabled)' : ''}`,
    });
    throw new ApiError(401, 'Email or password is incorrect');
  }
  await audit({ user: { id: user.id, name: user.name, role: user.role }, req, action: 'login', entity: 'user', entityId: user.id, summary: `${user.name} logged in` });

  // The token only travels in the httpOnly cookie, so page scripts can never read it
  const token = await signToken(user.id);
  const res = NextResponse.json(serialize({ user: toSessionUser(user) }));
  setSessionCookie(res, token);
  return res;
});
