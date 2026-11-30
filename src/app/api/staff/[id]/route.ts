import { prisma } from '@/lib/prisma';
import { authed, body, forbidden, notFound } from '@/lib/http';
import { pick } from '@/lib/fields';
import { staffPublicSpec, staffSpec } from '@/lib/specs';
import { destroyAll } from '@/lib/cloudinary';
import { canSeeHr } from '@/lib/staff';
import { audit, diff } from '@/lib/audit';

/** Full staff profile with teaching load and this month's attendance */
export const GET = authed(['admin', 'emis', 'department'], async (_req, { params, user }) => {
  const staff = await prisma.staff.findUnique({
    where: { id: params.id },
    include: {
      department: { select: { id: true, title: true } },
      user: { select: { id: true, email: true, role: true } },
      assignments: { include: { subject: { include: { program: { select: { id: true, title: true } } } } } },
    },
  });
  if (!staff) throw notFound('Staff member not found');
  if (!canSeeHr(user) || (user.role === 'department' && staff.departmentId !== user.departmentId)) throw forbidden();

  const monthStart = new Date();
  monthStart.setUTCDate(1);
  monthStart.setUTCHours(0, 0, 0, 0);
  const attendance = await prisma.staffAttendance.groupBy({
    by: ['status'],
    where: { staffId: staff.id, date: { gte: monthStart } },
    _count: true,
  });
  return { ...staff, attendanceThisMonth: Object.fromEntries(attendance.map((a) => [a.status, a._count])) };
});

export const PUT = authed(['admin', 'emis', 'editor'], async (req, { params, user }) => {
  const data = pick(await body(req), user.role === 'editor' ? staffPublicSpec : staffSpec, true);
  const before = await prisma.staff.findUnique({ where: { id: params.id } });
  const staff = await prisma.staff.update({ where: { id: params.id }, data });
  const changes = diff(before, data);
  if (changes.length) await audit({ user, req, action: 'update', entity: 'staff', entityId: staff.id, summary: `Edited staff ${staff.name}`, changes });
  return staff;
});

export const DELETE = authed(['admin', 'emis'], async (req, { params, user }) => {
  const staff = await prisma.staff.findUnique({ where: { id: params.id } });
  if (!staff) throw notFound();
  await prisma.staff.delete({ where: { id: params.id } });
  await audit({ user, req, action: 'delete', entity: 'staff', entityId: staff.id, summary: `Deleted staff ${staff.name}` });
  await destroyAll(staff.photo);
  return { ok: true };
});
