import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { authed, body, query } from '@/lib/http';
import { pick } from '@/lib/fields';
import { examSpec } from '@/lib/specs';
import { assertProgram, programScope, teacherAssignments } from '@/lib/scope';
import { examInclude } from '@/lib/exams';
import { audit } from '@/lib/audit';

/** GET ?programId=&term=&academicYearId= — teachers see exams for the classes they teach */
export const GET = authed(['admin', 'emis', 'department', 'teacher'], async (req, { user }) => {
  const q = query(req);
  const where: Prisma.ExamWhereInput = {};
  if (user.role === 'teacher') {
    const mine = await teacherAssignments(user);
    where.OR = mine.length
      ? mine.map((a) => ({ programId: a.subject.programId, term: a.subject.term }))
      : [{ id: '__none__' }];
  } else {
    where.program = programScope(user);
  }
  if (q.get('programId')) where.programId = q.get('programId')!;
  if (q.get('term')) where.term = Number(q.get('term'));
  if (q.get('academicYearId')) where.academicYearId = q.get('academicYearId')!;
  const items = await prisma.exam.findMany({
    where, include: examInclude, orderBy: [{ startDate: 'desc' }, { createdAt: 'desc' }],
  });
  return { items, total: items.length };
});

export const POST = authed(['admin', 'emis', 'department'], async (req, { user }) => {
  const data = pick(await body(req), examSpec) as Prisma.ExamUncheckedCreateInput;
  await assertProgram(user, data.programId);
  const exam = await prisma.exam.create({ data, include: examInclude });
  await audit({ user, req, action: 'create', entity: 'exam', entityId: exam.id, summary: `Created exam ${exam.title}` });
  return exam;
});
