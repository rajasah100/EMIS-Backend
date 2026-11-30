import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { authed, body } from '@/lib/http';
import { ownStructure } from '@/lib/feeStructures';
import { audit } from '@/lib/audit';

/**
 * POST { section? } — bill every active student in the structure's program + semester/year
 * (and batch, if the structure has one). Students already billed for it are skipped.
 */
export const POST = authed(['admin', 'department'], async (req, { params, user }) => {
  const s = await ownStructure(user, params.id);
  const b = await body<{ section?: string }>(req);
  const where: Prisma.StudentWhereInput = { programId: s.programId, term: s.term, status: 'active' };
  if (s.batch) where.batch = s.batch;
  if (b.section) where.section = String(b.section);
  const students = await prisma.student.findMany({ where, select: { id: true } });
  const { count } = await prisma.feeCharge.createMany({
    data: students.map((st) => ({
      studentId: st.id, structureId: s.id, title: s.title, term: s.term, amount: s.total,
      dueDate: s.dueDate, createdBy: user.name,
    })),
    skipDuplicates: true,
  });
  if (count) {
    await audit({ user, req, action: 'apply', entity: 'fee_structure', entityId: s.id, summary: `Applied fee structure "${s.title}" (Rs ${Number(s.total).toLocaleString('en-IN')}) to ${count} student(s)` });
  }
  return { ok: true, students: students.length, charged: count, skipped: students.length - count };
});
