import { prisma } from '@/lib/prisma';
import { authed, badRequest, body, query } from '@/lib/http';
import { teacherAssignments } from '@/lib/scope';

const include = {
  staff: { select: { id: true, name: true } },
  subject: { include: { program: { select: { id: true, title: true } } } },
} as const;

/**
 * GET /api/assignments?staffId=&subjectId=  (admin/emis)
 * GET /api/assignments?mine=1               (a teacher's own classes)
 */
export const GET = authed('any', async (req, { user }) => {
  const q = query(req);
  if (q.get('mine') === '1' || user.role === 'teacher') {
    const items = await teacherAssignments(user);
    return { items, total: items.length };
  }
  const where: Record<string, string> = {};
  if (q.get('staffId')) where.staffId = q.get('staffId')!;
  if (q.get('subjectId')) where.subjectId = q.get('subjectId')!;
  const items = await prisma.teachingAssignment.findMany({
    where, include, orderBy: [{ subject: { term: 'asc' } }, { subject: { title: 'asc' } }],
  });
  return { items, total: items.length };
});

export const POST = authed(['admin', 'emis'], async (req) => {
  const b = await body<{ staffId?: string; subjectId?: string; section?: string }>(req);
  if (!b.staffId || !b.subjectId) throw badRequest('Choose a teacher and a subject');
  return prisma.teachingAssignment.create({
    data: { staffId: b.staffId, subjectId: b.subjectId, section: (b.section || '').trim() },
    include,
  });
});
