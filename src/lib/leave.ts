import type { LeaveBalance, SessionUser } from '@/shared/types';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from './prisma';
import { badRequest, forbidden } from './http';

export const APPROVERS: SessionUser['role'][] = ['admin', 'emis', 'department'];
export const canApprove = (u: SessionUser) => APPROVERS.includes(u.role);

const DAY = 24 * 60 * 60 * 1000;

/** yyyy-mm-dd → midnight UTC (the column is a plain date) */
export function day(v: unknown, name: string) {
  const s = String(v || '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) throw badRequest(`${name} must be a date`);
  return new Date(`${s}T00:00:00Z`);
}

/** Every date in the range except Saturdays (the weekly holiday) */
export function workingDates(from: Date, to: Date) {
  const out: Date[] = [];
  for (let t = from.getTime(); t <= to.getTime(); t += DAY) {
    const d = new Date(t);
    if (d.getUTCDay() !== 6) out.push(d);
  }
  return out;
}

/** Leave quotas run over the academic year that contains the date, or the calendar year when none is set up */
export async function leaveYear(date = new Date()) {
  const year = await prisma.academicYear.findFirst({
    where: { startDate: { lte: date }, endDate: { gte: date } },
    orderBy: { startDate: 'desc' },
  });
  if (year?.startDate && year.endDate) return { from: year.startDate, to: year.endDate, name: year.name };
  const y = date.getUTCFullYear();
  return { from: new Date(Date.UTC(y, 0, 1)), to: new Date(Date.UTC(y, 11, 31)), name: String(y) };
}

/** Allowed, used (approved), pending and remaining days per leave type for one staff member */
export async function leaveBalances(staffId: string, date = new Date()): Promise<LeaveBalance[]> {
  const year = await leaveYear(date);
  const [types, taken] = await Promise.all([
    prisma.leaveType.findMany({ orderBy: [{ order: 'asc' }, { name: 'asc' }] }),
    prisma.leaveRequest.groupBy({
      by: ['leaveTypeId', 'status'],
      where: { staffId, status: { in: ['approved', 'pending'] }, fromDate: { gte: year.from, lte: year.to } },
      _sum: { days: true },
    }),
  ]);
  return types.map((t) => {
    const sum = (status: string) => taken.find((x) => x.leaveTypeId === t.id && x.status === status)?._sum.days ?? 0;
    const used = sum('approved');
    const pending = sum('pending');
    return {
      leaveTypeId: t.id, name: t.name, allowed: t.daysPerYear, used, pending,
      left: t.daysPerYear > 0 ? t.daysPerYear - used - pending : null,
    };
  });
}

/** Staff whose leave this user may see and act on */
export function leaveStaffScope(u: SessionUser): Prisma.StaffWhereInput {
  if (u.role === 'admin' || u.role === 'emis') return {};
  if (u.role === 'department') return { departmentId: u.departmentId ?? '__none__' };
  if (u.staffId) return { id: u.staffId };
  throw forbidden('This account is not linked to a staff record');
}

/** Approved leave shows up in the staff attendance register as "leave" */
export function markAttendance(r: { staffId: string; fromDate: Date; toDate: Date }, typeName: string) {
  return workingDates(r.fromDate, r.toDate).map((date) => prisma.staffAttendance.upsert({
    where: { staffId_date: { staffId: r.staffId, date } },
    update: { status: 'leave', remarks: `Leave: ${typeName}` },
    create: { staffId: r.staffId, date, status: 'leave', remarks: `Leave: ${typeName}` },
  }));
}

/** Undo markAttendance when approved leave is cancelled (only rows still marked as leave) */
export function clearAttendance(r: { staffId: string; fromDate: Date; toDate: Date }) {
  return prisma.staffAttendance.deleteMany({
    where: { staffId: r.staffId, date: { gte: r.fromDate, lte: r.toDate }, status: 'leave', remarks: { startsWith: 'Leave:' } },
  });
}
