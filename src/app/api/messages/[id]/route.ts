import { prisma } from '@/lib/prisma';
import { authed, body } from '@/lib/http';

export const PUT = authed(['admin', 'editor'], async (req, { params }) => {
  const b = await body<{ read?: boolean }>(req);
  return prisma.message.update({ where: { id: params.id }, data: { read: b.read !== false } });
});

export const DELETE = authed(['admin', 'editor'], async (_req, { params }) => {
  await prisma.message.delete({ where: { id: params.id } });
  return { ok: true };
});
