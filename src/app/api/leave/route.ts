import type { Prisma } from '@/generated/prisma/client';
import { LEAVE_STATUSES } from '@/shared/constants';
import { prisma } from '@/lib/prisma';
import { authed, badRequest, body, conflict, dayRange, forbidden, notFound, query } from '@/lib/http';
import { canApprove, day, leaveBalances, leaveStaffScope, workingDates } from '@/lib/leave';

const include = {
  staff: { select: { id: true, name: true, post: true } },
  leaveType: true,
} satisfies Prisma.LeaveRequestInclude;

/** GET ?status=&staffId=&mine=1&from=&to= — approvers see their staff, everyone else only their own */
export const GET = authed('any', async (req, { user }) => {
  const q = query(req);
  const mine = q.get('mine') === '1' || !canApprove(user);
  if (mine && !user.staffId) return { items: [], total: 0, balances: [] };
  const where: Prisma.LeaveRequestWhereInput = mine ? { staffId: user.staffId! } : { staff: leaveStaffScope(user) };
  if (!mine && q.get('staffId')) where.staffId = q.get('staffId')!;
  const status = q.get('status');
  if (status && (LEAVE_STATUSES as readonly string[]).includes(status)) where.status = status as Prisma.LeaveRequestWhereInput['status'];
  const range = dayRange(q.get('from'), q.get('to'));
  if (range) where.fromDate = range;

  const items = await prisma.leaveRequest.findMany({ where, include, orderBy: [{ fromDate: 'desc' }], take: 500 });
  const balanceFor = mine ? user.staffId : where.staffId as string | undefined;
  return { items, total: items.length, balances: balanceFor ? await leaveBalances(balanceFor) : [] };
});

/** POST { staffId?, leaveTypeId, fromDate, toDate, halfDay, reason } — staff apply for themselves, approvers for anyone they manage */
export const POST = authed('any', async (req, { user }) => {
  const b = await body(req);
  let staffId = String(b.staffId || '') || user.staffId || '';
  if (!staffId) throw forbidden('This account is not linked to a staff record');
  if (staffId !== user.staffId) {
    if (!canApprove(user)) throw forbidden('You can only apply for your own leave');
    const ok = await prisma.staff.findFirst({ where: { id: staffId, ...leaveStaffScope(user) }, select: { id: true } });
    if (!ok) throw forbidden('That staff member is outside your department');
  }
  staffId = String(staffId);

  const type = await prisma.leaveType.findUnique({ where: { id: String(b.leaveTypeId || '') } });
  if (!type) throw badRequest('Choose a leave type');
  const fromDate = day(b.fromDate, 'From');
  const toDate = day(b.toDate || b.fromDate, 'To');
  if (toDate < fromDate) throw badRequest('"To" must be on or after "From"');
  const halfDay = b.halfDay === true;
  if (halfDay && toDate.getTime() !== fromDate.getTime()) throw badRequest('A half day must start and end on the same date');
  const working = workingDates(fromDate, toDate).length;
  if (!working) throw badRequest('The chosen dates are all Saturdays');
  const days = halfDay ? 0.5 : working;

  const overlap = await prisma.leaveRequest.findFirst({
    where: { staffId, status: { in: ['pending', 'approved'] }, fromDate: { lte: toDate }, toDate: { gte: fromDate } },
  });
  if (overlap) throw conflict('There is already a leave request covering some of these dates');

  if (type.daysPerYear > 0) {
    const bal = (await leaveBalances(staffId, fromDate)).find((x) => x.leaveTypeId === type.id);
    if (bal && bal.left !== null && days > bal.left) {
      throw badRequest(`Only ${bal.left} day(s) of ${type.name} left this year (${bal.used} taken, ${bal.pending} pending)`);
    }
  }

  const staff = await prisma.staff.findUnique({ where: { id: staffId }, select: { id: true } });
  if (!staff) throw notFound('Staff member not found');
  return prisma.leaveRequest.create({
    data: {
      staffId, leaveTypeId: type.id, fromDate, toDate, days, halfDay,
      reason: String(b.reason || '').slice(0, 1000), appliedBy: user.name,
    },
    include,
  });
});
