import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { authed } from '@/lib/http';
import { receiptScope } from '@/lib/scope';

/** Collection figures for the fee desk dashboard */
export const GET = authed(['admin', 'department'], async (_req, { user }) => {
  const base: Prisma.FeeReceiptWhereInput = { ...receiptScope(user), voided: false };
  const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
  const startOfMonth = new Date(startOfDay); startOfMonth.setDate(1);

  const sum = async (where: Prisma.FeeReceiptWhereInput) => {
    const agg = await prisma.feeReceipt.aggregate({ where, _sum: { paid: true }, _count: true });
    return { amount: Number(agg._sum.paid ?? 0), count: agg._count };
  };

  const [today, month, all, students, recent] = await Promise.all([
    sum({ ...base, date: { gte: startOfDay } }),
    sum({ ...base, date: { gte: startOfMonth } }),
    sum(base),
    prisma.student.count({
      where: { status: 'active', ...(user.role === 'department' ? { departmentId: user.departmentId } : {}) },
    }),
    prisma.feeReceipt.findMany({ where: receiptScope(user), orderBy: { createdAt: 'desc' }, take: 8 }),
  ]);
  return { today, month, all, students, recent };
});
