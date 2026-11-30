import { SignJWT, jwtVerify } from 'jose';
import type { NextRequest, NextResponse } from 'next/server';
import type { SessionUser } from '@/shared/types';
import { prisma } from './prisma';

export const COOKIE = 'salhesh_token';

function secret() {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 16) throw new Error('JWT_SECRET is missing or too short — set it in backend/.env');
  return new TextEncoder().encode(s);
}

const maxAgeSeconds = () => {
  const raw = process.env.JWT_EXPIRES || '7d';
  const m = /^(\d+)([dh])$/.exec(raw);
  if (!m) return 7 * 24 * 3600;
  return Number(m[1]) * (m[2] === 'd' ? 24 * 3600 : 3600);
};

export async function signToken(userId: string) {
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${maxAgeSeconds()}s`)
    .sign(secret());
}

export function setSessionCookie(res: NextResponse, token: string) {
  res.cookies.set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: maxAgeSeconds(),
  });
}

export function clearSessionCookie(res: NextResponse) {
  res.cookies.set(COOKIE, '', { httpOnly: true, path: '/', maxAge: 0 });
}

type UserWithDept = {
  id: string; name: string; email: string; role: SessionUser['role'];
  departmentId: string | null; staffId: string | null;
  department: { title: string } | null;
};

export const toSessionUser = (u: UserWithDept): SessionUser => ({
  id: u.id,
  name: u.name,
  email: u.email,
  role: u.role,
  departmentId: u.departmentId,
  department: u.department?.title ?? null,
  staffId: u.staffId,
});

/** Reads the session from the httpOnly cookie (or an Authorization: Bearer header) */
export async function currentUser(req: NextRequest): Promise<SessionUser | null> {
  const header = req.headers.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : req.cookies.get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    if (!payload.sub) return null;
    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      include: { department: { select: { title: true } } },
    });
    if (!user || !user.active) return null;
    return toSessionUser(user);
  } catch {
    return null;
  }
}
