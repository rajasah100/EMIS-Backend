import { prisma } from '@/lib/prisma';
import { authed, badRequest, body, notFound } from '@/lib/http';
import { receiptScope } from '@/lib/scope';
import { audit } from '@/lib/audit';

/** Receipts are financial records — they are voided with a reason, never edited or deleted */
export const PUT = authed(['admin', 'department'], async (req, { params, user }) => {
  const { reason } = await body<{ reason?: string }>(req);
  if (!reason?.trim()) throw badRequest('Give a reason for voiding');
  const receipt = await prisma.feeReceipt.findFirst({ where: { id: params.id, ...receiptScope(user) } });
  if (!receipt) throw notFound('Receipt not found');
  const saved = await prisma.feeReceipt.update({
    where: { id: receipt.id },
    data: { voided: true, voidReason: `${reason.trim()} — ${user.name}` },
  });
  await audit({
    user, req, action: 'void', entity: 'receipt', entityId: receipt.id,
    summary: `Voided receipt ${receipt.billNo} (${receipt.studentName}, Rs ${Number(receipt.paid).toLocaleString('en-IN')}): ${reason.trim()}`,
    changes: [{ field: 'voided', from: false, to: true }],
  });
  return saved;
});
