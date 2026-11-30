import type { SessionUser } from '@/shared/types';
import type { Prisma } from '@/generated/prisma/client';

/** Fields the public website may see — no DOB, citizenship, PAN or employment data */
export const publicStaffSelect = {
  id: true, slug: true, name: true, post: true, qualification: true, email: true, phone: true,
  photo: true, order: true, published: true, departmentId: true,
  department: { select: { id: true, title: true } },
} satisfies Prisma.StaffSelect;

/** Full HR records: admin and EMIS officers see everyone, a department its own staff */
export function canSeeHr(u: SessionUser | null) {
  return !!u && ['admin', 'emis', 'department'].includes(u.role);
}

export function staffScope(u: SessionUser): Prisma.StaffWhereInput {
  if (u.role === 'department') return { departmentId: u.departmentId ?? '__none__' };
  return {};
}
