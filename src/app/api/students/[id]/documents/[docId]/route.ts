import { prisma } from '@/lib/prisma';
import { authed, notFound } from '@/lib/http';
import { studentScope } from '@/lib/scope';
import { destroyAll } from '@/lib/cloudinary';

/** Deletes the record and the file on Cloudinary */
export const DELETE = authed(['admin', 'emis', 'department'], async (_req, { params, user }) => {
  const doc = await prisma.studentDocument.findFirst({
    where: { id: params.docId, studentId: params.id, student: studentScope(user) },
  });
  if (!doc) throw notFound('Document not found');
  await prisma.studentDocument.delete({ where: { id: doc.id } });
  await destroyAll(doc.file);
  return { ok: true };
});
