import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { authed, badRequest, body, query } from '@/lib/http';
import { assertProgram, programScope } from '@/lib/scope';
import { structureLines } from '@/lib/dues';

const ROLES = ['admin', 'department'] as const;

/** GET ?programId=&term= */
export const GET = authed([...ROLES], async (req, { user }) => {
  const q = query(req);
  const where: Prisma.FeeStructureWhereInput = { program: programScope(user) };
  if (q.get('programId')) where.programId = q.get('programId')!;
  if (q.get('term')) where.term = Number(q.get('term'));
  const items = await prisma.feeStructure.findMany({
    where,
    include: { program: { select: { id: true, title: true } }, _count: { select: { charges: true } } },
    orderBy: [{ program: { order: 'asc' } }, { term: 'asc' }, { batch: 'desc' }, { title: 'asc' }],
  });
  return { items, total: items.length };
});

export const POST = authed([...ROLES], async (req, { user }) => {
  const b = await body(req);
  const programId = String(b.programId || '');
  if (!programId) throw badRequest('Choose a program');
  await assertProgram(user, programId);
  const term = Number(b.term);
  if (!Number.isInteger(term) || term < 1) throw badRequest('Choose a semester/year');
  const title = String(b.title || '').trim();
  if (!title) throw badRequest('Title is required');
  const { lines, total } = structureLines(b.lines);
  if (!lines.length) throw badRequest('Add at least one fee heading');
  return prisma.feeStructure.create({
    data: {
      title, programId, term, batch: String(b.batch || '').trim(), lines, total,
      dueDate: b.dueDate ? new Date(String(b.dueDate)) : null,
    },
  });
});
