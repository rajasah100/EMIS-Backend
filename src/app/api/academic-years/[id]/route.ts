import { prisma } from '@/lib/prisma';
import { authed, body } from '@/lib/http';
import { pick } from '@/lib/fields';
import { academicYearSpec } from '@/lib/specs';

export const PUT = authed(['admin', 'emis'], async (req, { params }) => {
  const data = pick(await body(req), academicYearSpec, true);
  return prisma.$transaction(async (tx) => {
    if (data.isCurrent) await tx.academicYear.updateMany({ where: { id: { not: params.id } }, data: { isCurrent: false } });
    return tx.academicYear.update({ where: { id: params.id }, data });
  });
});

/** Exams keep their data; they just lose the year label */
export const DELETE = authed(['admin', 'emis'], async (_req, { params }) => {
  await prisma.academicYear.delete({ where: { id: params.id } });
  return { ok: true };
});
