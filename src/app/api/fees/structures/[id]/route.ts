import { prisma } from '@/lib/prisma';
import { authed, badRequest, body } from '@/lib/http';
import { structureLines } from '@/lib/dues';
import { ownStructure } from '@/lib/feeStructures';

/** Editing changes future applications only — charges already applied keep their amounts */
export const PUT = authed(['admin', 'department'], async (req, { params, user }) => {
  await ownStructure(user, params.id);
  const b = await body(req);
  const data: Record<string, unknown> = {};
  if ('title' in b) {
    data.title = String(b.title || '').trim();
    if (!data.title) throw badRequest('Title is required');
  }
  if ('batch' in b) data.batch = String(b.batch || '').trim();
  if ('dueDate' in b) data.dueDate = b.dueDate ? new Date(String(b.dueDate)) : null;
  if ('lines' in b) {
    const { lines, total } = structureLines(b.lines);
    if (!lines.length) throw badRequest('Add at least one fee heading');
    Object.assign(data, { lines, total });
  }
  return prisma.feeStructure.update({ where: { id: params.id }, data });
});

/** Charges already applied stay on the students' accounts */
export const DELETE = authed(['admin', 'department'], async (_req, { params, user }) => {
  await ownStructure(user, params.id);
  await prisma.feeStructure.delete({ where: { id: params.id } });
  return { ok: true };
});
