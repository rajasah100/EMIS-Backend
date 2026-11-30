import { DOCUMENT_CATEGORIES } from '@/shared/constants';
import { prisma } from '@/lib/prisma';
import { authed, badRequest, body, notFound } from '@/lib/http';
import { studentScope } from '@/lib/scope';

const ROLES = ['admin', 'emis', 'department'] as const;

export const GET = authed([...ROLES], async (_req, { params, user }) => {
  const student = await prisma.student.findFirst({ where: { id: params.id, ...studentScope(user) }, select: { id: true } });
  if (!student) throw notFound('Student not found');
  const items = await prisma.studentDocument.findMany({ where: { studentId: student.id }, orderBy: { createdAt: 'desc' } });
  return { items, total: items.length };
});

/** POST { title, category, file } — `file` is the asset returned by /api/upload */
export const POST = authed([...ROLES], async (req, { params, user }) => {
  const student = await prisma.student.findFirst({ where: { id: params.id, ...studentScope(user) }, select: { id: true } });
  if (!student) throw notFound('Student not found');
  const b = await body(req);
  const file = b.file as { url?: unknown; publicId?: unknown } | null;
  if (!file || typeof file.url !== 'string' || typeof file.publicId !== 'string') throw badRequest('Upload a file first');
  const category = String(b.category || 'Other');
  if (!(DOCUMENT_CATEGORIES as readonly string[]).includes(category)) throw badRequest('Unknown document category');
  return prisma.studentDocument.create({
    data: {
      studentId: student.id,
      title: String(b.title || '').trim() || category,
      category,
      file: b.file as object,
      uploadedBy: user.name,
    },
  });
});
