import { prisma } from '@/lib/prisma';
import { authed, body, conflict, notFound } from '@/lib/http';
import { pick } from '@/lib/fields';
import { studentSpec } from '@/lib/specs';
import { studentScope } from '@/lib/scope';
import { normaliseStudent, studentInclude } from '@/lib/students';
import { examResults } from '@/lib/results';
import { destroyAll } from '@/lib/cloudinary';
import { balanceOf } from '@/lib/dues';
import { audit, diff } from '@/lib/audit';

/** Full profile: details, attendance summary, exam results, fee history, balance and documents */
export const GET = authed(['admin', 'emis', 'department'], async (_req, { params, user }) => {
  const student = await prisma.student.findFirst({
    where: { id: params.id, ...studentScope(user) },
    include: studentInclude,
  });
  if (!student) throw notFound('Student not found');

  const [attendance, examIds, receipts, charges, balance, documents] = await Promise.all([
    prisma.attendanceRecord.groupBy({ by: ['status'], where: { studentId: student.id }, _count: true }),
    prisma.mark.findMany({ where: { studentId: student.id }, distinct: ['examId'], select: { examId: true } }),
    prisma.feeReceipt.findMany({ where: { studentId: student.id }, orderBy: { date: 'desc' } }),
    prisma.feeCharge.findMany({ where: { studentId: student.id }, orderBy: [{ term: 'asc' }, { createdAt: 'asc' }] }),
    balanceOf(student.id),
    prisma.studentDocument.findMany({ where: { studentId: student.id }, orderBy: { createdAt: 'desc' } }),
  ]);

  const results = await Promise.all(examIds.map(async ({ examId }) => {
    const ledger = await examResults(examId, student.id);
    return { exam: ledger.exam, result: ledger.results[0] ?? null };
  }));
  results.sort((a, b) => (b.exam.startDate?.getTime() ?? 0) - (a.exam.startDate?.getTime() ?? 0));

  const counts = Object.fromEntries(attendance.map((a) => [a.status, a._count])) as Record<string, number>;
  const days = Object.values(counts).reduce((a, b) => a + b, 0);
  const attended = (counts.present || 0) + (counts.late || 0);

  return {
    ...student,
    attendance: { ...counts, days, percent: days ? Math.round((attended / days) * 1000) / 10 : null },
    results,
    receipts,
    paidTotal: receipts.filter((r) => !r.voided).reduce((sum, r) => sum + Number(r.paid), 0),
    charges,
    balance,
    documents,
  };
});

export const PUT = authed(['admin', 'emis', 'department'], async (req, { params, user }) => {
  const existing = await prisma.student.findFirst({ where: { id: params.id, ...studentScope(user) } });
  if (!existing) throw notFound('Student not found');
  const data = await normaliseStudent(user, pick(await body(req), studentSpec, true), true);
  const saved = await prisma.student.update({ where: { id: params.id }, data, include: studentInclude });
  const changes = diff(existing, data);
  if (changes.length) {
    await audit({ user, req, action: 'update', entity: 'student', entityId: saved.id, summary: `Edited ${saved.name} (${saved.studentId})`, changes });
  }
  return saved;
});

/** Only admins delete, and never a student with receipts — set the status instead */
export const DELETE = authed(['admin'], async (req, { params, user }) => {
  const student = await prisma.student.findUnique({ where: { id: params.id } });
  if (!student) throw notFound('Student not found');
  const receipts = await prisma.feeReceipt.count({ where: { studentId: params.id } });
  if (receipts) throw conflict('This student has fee receipts — change the status to dropout/transferred instead');
  const documents = await prisma.studentDocument.findMany({ where: { studentId: params.id }, select: { file: true } });
  await prisma.student.delete({ where: { id: params.id } });
  await audit({ user, req, action: 'delete', entity: 'student', entityId: student.id, summary: `Deleted student ${student.name} (${student.studentId})` });
  await destroyAll([student.photo, ...documents.map((d) => d.file)]);
  return { ok: true };
});
