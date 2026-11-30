import { prisma } from '@/lib/prisma';
import { authed, body, conflict } from '@/lib/http';
import { pick } from '@/lib/fields';
import { subjectSpec } from '@/lib/specs';

export const PUT = authed(['admin', 'emis'], async (req, { params }) => {
  const data = pick(await body(req), subjectSpec, true);
  return prisma.subject.update({ where: { id: params.id }, data });
});

export const DELETE = authed(['admin', 'emis'], async (_req, { params }) => {
  const marks = await prisma.mark.count({ where: { subjectId: params.id } });
  if (marks) throw conflict(`${marks} mark(s) are recorded for this subject — it cannot be deleted`);
  await prisma.subject.delete({ where: { id: params.id } });
  return { ok: true };
});
