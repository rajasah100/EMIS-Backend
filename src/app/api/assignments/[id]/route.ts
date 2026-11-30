import { prisma } from '@/lib/prisma';
import { authed } from '@/lib/http';

export const DELETE = authed(['admin', 'emis'], async (_req, { params }) => {
  await prisma.teachingAssignment.delete({ where: { id: params.id } });
  return { ok: true };
});
