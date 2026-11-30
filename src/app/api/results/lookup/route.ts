import { prisma } from '@/lib/prisma';
import { badRequest, body, clientIp, notFound, open } from '@/lib/http';
import { rateLimit } from '@/lib/rateLimit';
import { examResults } from '@/lib/results';

/**
 * Public result lookup — POST { studentId, dateOfBirth: "yyyy-mm-dd" }
 * Both must match, and only exams marked "result published" are returned.
 */
export const POST = open(async (req) => {
  rateLimit(`results:${clientIp(req)}`, 20, 15 * 60 * 1000, 'Too many lookups — try again in 15 minutes');
  const b = await body<{ studentId?: string; dateOfBirth?: string }>(req);
  const code = (b.studentId || '').trim();
  const dob = (b.dateOfBirth || '').trim();
  if (!code || !/^\d{4}-\d{2}-\d{2}$/.test(dob)) throw badRequest('Enter your student ID and date of birth');

  const student = await prisma.student.findFirst({
    where: { studentId: { equals: code, mode: 'insensitive' } },
    include: { program: { select: { title: true } } },
  });
  const matches = student?.dateOfBirth && student.dateOfBirth.toISOString().slice(0, 10) === dob;
  if (!student || !matches) throw notFound('No student matches that ID and date of birth');

  const exams = await prisma.exam.findMany({
    where: { resultPublished: true, marks: { some: { studentId: student.id } } },
    orderBy: [{ startDate: 'desc' }, { createdAt: 'desc' }],
    select: { id: true },
  });
  const results = await Promise.all(exams.map(async ({ id }) => {
    const ledger = await examResults(id, student.id);
    return {
      exam: {
        id: ledger.exam.id, title: ledger.exam.title, term: ledger.exam.term,
        program: ledger.exam.program.title, academicYear: ledger.exam.academicYear?.name ?? '',
      },
      result: ledger.results[0] ?? null,
    };
  }));

  return {
    student: {
      name: student.name, studentId: student.studentId, program: student.program?.title ?? '',
      term: student.term, rollNo: student.rollNo, symbolNo: student.symbolNo,
    },
    results,
  };
});
