import { prisma } from '@/lib/prisma';
import { authed, body, conflict } from '@/lib/http';
import { pick } from '@/lib/fields';
import { leaveTypeSpec } from '@/lib/specs';

export const PUT = authed(['admin', 'emis'], async (req, { params }) => (
  prisma.leaveType.update({ where: { id: params.id }, data: pick(await body(req), leaveTypeSpec, true) })
));

export const DELETE = authed(['admin', 'emis'], async (_req, { params }) => {
  const used = await prisma.leaveRequest.count({ where: { leaveTypeId: params.id } });
  if (used) throw conflict('Leave has already been taken under this type — it cannot be deleted');
  await prisma.leaveType.delete({ where: { id: params.id } });
  return { ok: true };
});
