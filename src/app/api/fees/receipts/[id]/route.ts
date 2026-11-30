import { prisma } from '@/lib/prisma';
import { authed, notFound } from '@/lib/http';
import { receiptScope } from '@/lib/scope';

export const GET = authed(['admin', 'department'], async (_req, { params, user }) => {
  const receipt = await prisma.feeReceipt.findFirst({ where: { id: params.id, ...receiptScope(user) } });
  if (!receipt) throw notFound('Receipt not found');
  return receipt;
});
