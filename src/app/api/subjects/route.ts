import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { authed, body, query } from '@/lib/http';
import { pick } from '@/lib/fields';
import { subjectSpec } from '@/lib/specs';
import { programScope } from '@/lib/scope';

/** GET /api/subjects?programId=&term= — any staff account can read the course structure */
export const GET = authed('any', async (req, { user }) => {
  const q = query(req);
  const where: Prisma.SubjectWhereInput = { program: programScope(user) };
  if (q.get('programId')) where.programId = q.get('programId')!;
  if (q.get('term')) where.term = Number(q.get('term'));
  const items = await prisma.subject.findMany({
    where,
    include: {
      program: { select: { id: true, title: true } },
      assignments: { include: { staff: { select: { id: true, name: true } } } },
    },
    orderBy: [{ program: { order: 'asc' } }, { term: 'asc' }, { order: 'asc' }, { code: 'asc' }],
  });
  return { items, total: items.length };
});

export const POST = authed(['admin', 'emis'], async (req) => {
  const data = pick(await body(req), subjectSpec) as Prisma.SubjectUncheckedCreateInput;
  return prisma.subject.create({ data });
});
