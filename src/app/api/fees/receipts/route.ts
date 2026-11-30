import type { Prisma } from '@/generated/prisma/client';
import { PAYMENT_METHODS } from '@/shared/constants';
import { prisma } from '@/lib/prisma';
import { authed, badRequest, body, dayRange, forbidden, intParam, query } from '@/lib/http';
import { receiptScope, studentScope } from '@/lib/scope';
import { computeTotals, nextBillNo } from '@/lib/fees';
import { balanceOf } from '@/lib/dues';
import { audit } from '@/lib/audit';

const ROLES = ['admin', 'department'] as const;

/** GET ?q=&from=&to=&studentId= */
export const GET = authed([...ROLES], async (req, { user }) => {
  const q = query(req);
  const where: Prisma.FeeReceiptWhereInput = { ...receiptScope(user) };
  if (q.get('studentId')) where.studentId = q.get('studentId');
  const range = dayRange(q.get('from'), q.get('to'));
  if (range) where.date = range;
  const search = q.get('q')?.trim();
  if (search) {
    where.OR = [
      { billNo: { contains: search, mode: 'insensitive' } },
      { studentName: { contains: search, mode: 'insensitive' } },
      { studentCode: { contains: search, mode: 'insensitive' } },
    ];
  }
  const limit = intParam(q.get('limit'), 200, 1000);
  const [items, total, agg] = await Promise.all([
    prisma.feeReceipt.findMany({ where, orderBy: [{ date: 'desc' }, { createdAt: 'desc' }], take: limit }),
    prisma.feeReceipt.count({ where }),
    prisma.feeReceipt.aggregate({ where: { ...where, voided: false }, _sum: { paid: true } }),
  ]);
  return { items, total, collected: Number(agg._sum.paid ?? 0) };
});

/** Issue a receipt — every total is recomputed here, and the bill number is atomic */
export const POST = authed([...ROLES], async (req, { user }) => {
  const b = await body(req);
  const studentId = b.studentId ? String(b.studentId) : null;
  if (!b.studentName && !studentId) throw badRequest('Choose a student or type a name');

  const student = studentId
    ? await prisma.student.findFirst({
      where: { id: studentId, ...studentScope(user) },
      include: { program: { select: { title: true } }, department: { select: { id: true, title: true } } },
    })
    : null;
  if (studentId && !student) throw forbidden('That student is outside your department');

  let departmentId: string | null = student?.departmentId ?? (b.departmentId ? String(b.departmentId) : null);
  if (user.role === 'department') departmentId = user.departmentId;
  const department = departmentId ? await prisma.department.findUnique({ where: { id: departmentId } }) : null;

  const method = String(b.paymentMethod || 'Cash');
  if (!(PAYMENT_METHODS as readonly string[]).includes(method)) throw badRequest('Unknown payment method');

  const totals = computeTotals(b);
  if (!totals.lines.length) throw badRequest('Add at least one fee heading');
  const date = b.date ? new Date(String(b.date)) : new Date();
  if (Number.isNaN(date.getTime())) throw badRequest('Invalid date');

  const receipt = await prisma.feeReceipt.create({
    data: {
      billNo: await nextBillNo(date),
      date,
      studentId: student?.id ?? null,
      studentName: student?.name || String(b.studentName),
      studentCode: student?.studentId || String(b.studentCode || ''),
      program: student?.program?.title || String(b.program || ''),
      departmentId,
      departmentName: department?.title || '',
      heading: String(b.heading || 'Fee').slice(0, 120),
      paymentMethod: method,
      bank: String(b.bank || ''),
      depositedBy: String(b.depositedBy || 'self'),
      remarks: String(b.remarks || ''),
      receivedBy: user.name,
      lines: totals.lines,
      subTotal: totals.subTotal,
      scholarship: totals.scholarship,
      previousBalance: totals.previousBalance,
      rebate: totals.rebate,
      total: totals.total,
      paid: totals.paid,
      advance: totals.advance,
      amountInWords: totals.amountInWords,
    },
  });
  await audit({
    user, req, action: 'create', entity: 'receipt', entityId: receipt.id,
    summary: `Receipt ${receipt.billNo}: Rs ${Number(receipt.paid).toLocaleString('en-IN')} from ${receipt.studentName} (${receipt.heading})`,
  });
  // balance: what the student still owes on their fee account after this receipt
  return { ...receipt, dueAmount: totals.dueAmount, balance: student ? await balanceOf(student.id) : null };
});
