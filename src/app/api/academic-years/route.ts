import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { authed, body } from '@/lib/http';
import { pick } from '@/lib/fields';
import { academicYearSpec } from '@/lib/specs';

export const GET = authed('any', async () => {
  const items = await prisma.academicYear.findMany({ orderBy: { name: 'desc' } });
  return { items, total: items.length };
});

/** Marking a year current un-marks every other year */
export const POST = authed(['admin', 'emis'], async (req) => {
  const data = pick(await body(req), academicYearSpec) as Prisma.AcademicYearCreateInput;
  return prisma.$transaction(async (tx) => {
    if (data.isCurrent) await tx.academicYear.updateMany({ data: { isCurrent: false } });
    return tx.academicYear.create({ data });
  });
});
