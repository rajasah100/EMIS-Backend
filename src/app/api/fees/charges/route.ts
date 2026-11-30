import { prisma } from '@/lib/prisma';
import { authed, badRequest, body, notFound, query } from '@/lib/http';
import { studentScope } from '@/lib/scope';
import { balanceOf } from '@/lib/dues';
import { audit } from '@/lib/audit';

/** GET ?studentId= → the student's charges and balance */
export const GET = authed(['admin', 'department', 'emis'], async (req, { user }) => {
  const studentId = query(req).get('studentId');
  if (!studentId) throw badRequest('studentId is required');
  const student = await prisma.student.findFirst({ where: { id: studentId, ...studentScope(user) }, select: { id: true } });
  if (!student) throw notFound('Student not found');
  const [items, balance] = await Promise.all([
    prisma.feeCharge.findMany({ where: { studentId }, orderBy: [{ term: 'asc' }, { createdAt: 'asc' }] }),
    balanceOf(studentId),
  ]);
  return { items, total: items.length, balance };
});

/** A one-off charge (fine, re-exam fee, …) for one student; a negative amount is a waiver */
export const POST = authed(['admin', 'department'], async (req, { user }) => {
  const b = await body(req);
  const student = await prisma.student.findFirst({ where: { id: String(b.studentId || ''), ...studentScope(user) } });
  if (!student) throw notFound('Student not found');
  const title = String(b.title || '').trim();
  const amount = Number(b.amount);
  if (!title) throw badRequest('Title is required');
  if (!Number.isFinite(amount) || amount === 0) throw badRequest('Enter an amount');
  const charge = await prisma.feeCharge.create({
    data: {
      studentId: student.id, title, amount, term: Number(b.term) || student.term,
      dueDate: b.dueDate ? new Date(String(b.dueDate)) : null,
      remarks: String(b.remarks || ''), createdBy: user.name,
    },
  });
  await audit({ user, req, action: 'create', entity: 'charge', entityId: charge.id, summary: `Charged ${student.name} (${student.studentId}) Rs ${amount.toLocaleString('en-IN')} — ${title}` });
  return charge;
});
