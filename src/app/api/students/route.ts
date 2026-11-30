import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { authed, body, intParam, query } from '@/lib/http';
import { pick } from '@/lib/fields';
import { studentSpec } from '@/lib/specs';
import { normaliseStudent, studentInclude, studentWhere } from '@/lib/students';
import { audit } from '@/lib/audit';

const ROLES = ['admin', 'emis', 'department'] as const;

/** Student records are never public */
export const GET = authed([...ROLES], async (req, { user }) => {
  const q = query(req);
  const where = studentWhere(user, q);
  const limit = intParam(q.get('limit'), 50, 1000);
  const page = intParam(q.get('page'), 1);
  const sort = q.get('sort') === 'recent'
    ? [{ createdAt: 'desc' as const }]
    : [{ term: 'asc' as const }, { rollNo: 'asc' as const }, { name: 'asc' as const }];
  const [items, total] = await Promise.all([
    prisma.student.findMany({ where, include: studentInclude, orderBy: sort, take: limit, skip: (page - 1) * limit }),
    prisma.student.count({ where }),
  ]);
  return { items, total, page, limit };
});

export const POST = authed([...ROLES], async (req, { user }) => {
  const data = await normaliseStudent(user, pick(await body(req), studentSpec), false);
  const created = await prisma.student.create({
    data: data as Prisma.StudentUncheckedCreateInput,
    include: studentInclude,
  });
  await audit({ user, req, action: 'create', entity: 'student', entityId: created.id, summary: `Added student ${created.name} (${created.studentId})` });
  return created;
});
