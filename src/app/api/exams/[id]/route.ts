import { prisma } from '@/lib/prisma';
import { authed, body } from '@/lib/http';
import { pick } from '@/lib/fields';
import { examSpec } from '@/lib/specs';
import { assertProgram } from '@/lib/scope';
import { examInclude, loadExam } from '@/lib/exams';
import { audit, diff } from '@/lib/audit';

export const GET = authed(['admin', 'emis', 'department', 'teacher'], async (_req, { params, user }) => {
  const exam = await loadExam(user, params.id);
  const subjects = await prisma.subject.findMany({
    where: { programId: exam.programId, term: exam.term },
    orderBy: [{ order: 'asc' }, { code: 'asc' }],
  });
  return { ...exam, subjects };
});

export const PUT = authed(['admin', 'emis', 'department'], async (req, { params, user }) => {
  const before = await loadExam(user, params.id);
  const data = pick(await body(req), examSpec, true);
  if (data.programId) await assertProgram(user, String(data.programId));
  const exam = await prisma.exam.update({ where: { id: params.id }, data, include: examInclude });
  const changes = diff(before, data);
  if (changes.length) {
    const published = changes.find((c) => c.field === 'resultPublished');
    await audit({
      user, req, action: published ? (exam.resultPublished ? 'publish' : 'unpublish') : 'update', entity: 'exam', entityId: exam.id,
      summary: published ? `${exam.resultPublished ? 'Published' : 'Unpublished'} results of ${exam.title}` : `Edited exam ${exam.title}`, changes,
    });
  }
  return exam;
});

/** Deletes the exam and every mark entered for it */
export const DELETE = authed(['admin', 'emis'], async (req, { params, user }) => {
  const exam = await loadExam(user, params.id);
  const marks = await prisma.mark.count({ where: { examId: exam.id } });
  await prisma.exam.delete({ where: { id: params.id } });
  await audit({ user, req, action: 'delete', entity: 'exam', entityId: exam.id, summary: `Deleted exam ${exam.title} and its ${marks} mark(s)` });
  return { ok: true };
});
