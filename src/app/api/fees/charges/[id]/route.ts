import { prisma } from '@/lib/prisma';
import { authed, notFound } from '@/lib/http';
import { studentScope } from '@/lib/scope';
import { audit } from '@/lib/audit';

/** Remove a charge added by mistake (receipts are never touched) */
export const DELETE = authed(['admin', 'department'], async (req, { params, user }) => {
  const charge = await prisma.feeCharge.findFirst({
    where: { id: params.id, student: studentScope(user) }, include: { student: { select: { name: true, studentId: true } } },
  });
  if (!charge) throw notFound('Charge not found');
  await prisma.feeCharge.delete({ where: { id: charge.id } });
  await audit({ user, req, action: 'delete', entity: 'charge', entityId: charge.id, summary: `Removed charge "${charge.title}" (Rs ${Number(charge.amount).toLocaleString('en-IN')}) from ${charge.student.name} (${charge.student.studentId})` });
  return { ok: true };
});
