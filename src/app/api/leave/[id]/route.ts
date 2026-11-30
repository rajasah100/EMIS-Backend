import { prisma } from '@/lib/prisma';
import { authed, badRequest, body, conflict, forbidden, notFound } from '@/lib/http';
import { canApprove, clearAttendance, leaveStaffScope, markAttendance } from '@/lib/leave';
import { audit } from '@/lib/audit';

/**
 * PUT { action: 'approve' | 'reject' | 'cancel', note? }
 *  approve / reject → approvers, while pending (approval marks the days as leave in staff attendance)
 *  cancel           → the applicant while pending; approvers also after approval (the attendance marks are removed)
 */
export const PUT = authed('any', async (req, { params, user }) => {
  const b = await body<{ action?: string; note?: string }>(req);
  const request = await prisma.leaveRequest.findUnique({ where: { id: params.id }, include: { leaveType: true, staff: { select: { name: true } } } });
  if (!request) throw notFound('Leave request not found');

  const own = !!user.staffId && request.staffId === user.staffId;
  const manages = canApprove(user)
    && !!(await prisma.staff.findFirst({ where: { id: request.staffId, ...leaveStaffScope(user) }, select: { id: true } }));
  const note = String(b.note || '').slice(0, 500);
  const review = { reviewedBy: user.name, reviewedAt: new Date(), reviewNote: note };
  const days = `${request.days} day(s) of ${request.leaveType.name}`;
  const log = async <T,>(action: string, verb: string, row: T) => {
    await audit({ user, req, action, entity: 'leave', entityId: request.id, summary: `${verb} ${request.staff.name}'s ${days}${note ? ` — ${note}` : ''}` });
    return row;
  };

  switch (b.action) {
    case 'approve':
    case 'reject': {
      if (!manages) throw forbidden();
      if (request.status !== 'pending') throw conflict(`This request is already ${request.status}`);
      if (b.action === 'reject') {
        return log('reject', 'Rejected', await prisma.leaveRequest.update({ where: { id: request.id }, data: { status: 'rejected', ...review } }));
      }
      const [updated] = await prisma.$transaction([
        prisma.leaveRequest.update({ where: { id: request.id }, data: { status: 'approved', ...review } }),
        ...markAttendance(request, request.leaveType.name),
      ]);
      return log('approve', 'Approved', updated);
    }
    case 'cancel': {
      if (request.status === 'pending' && (own || manages)) {
        return log('cancel', 'Cancelled', await prisma.leaveRequest.update({ where: { id: request.id }, data: { status: 'cancelled', ...review } }));
      }
      if (request.status === 'approved' && manages) {
        const [updated] = await prisma.$transaction([
          prisma.leaveRequest.update({ where: { id: request.id }, data: { status: 'cancelled', ...review } }),
          clearAttendance(request),
        ]);
        return log('cancel', 'Cancelled approved', updated);
      }
      throw forbidden(request.status === 'approved' ? 'Ask the office to cancel approved leave' : `This request is already ${request.status}`);
    }
    default:
      throw badRequest('action must be approve, reject or cancel');
  }
});
