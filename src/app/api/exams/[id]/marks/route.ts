import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { authed, badRequest, body, notFound, query } from '@/lib/http';
import { assertClass } from '@/lib/scope';
import { loadExam } from '@/lib/exams';
import { audit, type Change } from '@/lib/audit';

const ROLES = ['admin', 'emis', 'department', 'teacher'] as const;

async function subjectFor(examProgramId: string, examTerm: number, subjectId: string | null | undefined) {
  if (!subjectId) throw badRequest('Choose a subject');
  const subject = await prisma.subject.findUnique({ where: { id: subjectId } });
  if (!subject || subject.programId !== examProgramId || subject.term !== examTerm) {
    throw notFound('That subject is not part of this exam');
  }
  return subject;
}

/** Students currently in the class plus anyone who already has a mark for this subject */
function rosterWhere(exam: { id: string; programId: string; term: number }, subjectId: string, section: string): Prisma.StudentWhereInput {
  return {
    OR: [
      { programId: exam.programId, term: exam.term, status: 'active', ...(section ? { section } : {}) },
      { marks: { some: { examId: exam.id, subjectId } } },
    ],
  };
}

/** GET ?subjectId=&section= → marks grid for one subject */
export const GET = authed([...ROLES], async (req, { params, user }) => {
  const q = query(req);
  const exam = await loadExam(user, params.id);
  const subject = await subjectFor(exam.programId, exam.term, q.get('subjectId'));
  const section = q.get('section') || '';
  await assertClass(user, { programId: exam.programId, subjectId: subject.id, section });

  const students = await prisma.student.findMany({
    where: rosterWhere(exam, subject.id, section),
    select: {
      id: true, name: true, rollNo: true, studentId: true,
      marks: { where: { examId: exam.id, subjectId: subject.id } },
    },
    orderBy: [{ rollNo: 'asc' }, { name: 'asc' }],
  });
  return {
    subject,
    rows: students.map((s) => ({
      studentId: s.id,
      name: s.name,
      rollNo: s.rollNo,
      code: s.studentId,
      theory: s.marks[0]?.theory ?? null,
      practical: s.marks[0]?.practical ?? null,
      absent: s.marks[0]?.absent ?? false,
    })),
  };
});

type Row = { studentId: string; theory?: number | string | null; practical?: number | string | null; absent?: boolean };

/** POST { subjectId, section, rows: [{ studentId, theory, practical, absent }] } — blank rows clear the mark */
export const POST = authed([...ROLES], async (req, { params, user }) => {
  const b = await body<{ subjectId?: string; section?: string; rows?: Row[] }>(req);
  const exam = await loadExam(user, params.id);
  const subject = await subjectFor(exam.programId, exam.term, b.subjectId);
  const section = b.section || '';
  await assertClass(user, { programId: exam.programId, subjectId: subject.id, section });
  if (!Array.isArray(b.rows)) throw badRequest('Nothing to save');

  const allowed = new Map((await prisma.student.findMany({
    where: rosterWhere(exam, subject.id, section), select: { id: true, name: true },
  })).map((s) => [s.id, s.name]));

  const num = (v: Row['theory'], max: number, what: string, who: string) => {
    if (v === null || v === undefined || v === '') return null;
    const n = Number(v);
    if (!Number.isFinite(n) || n < 0 || n > max) throw badRequest(`${what} for ${who} must be between 0 and ${max}`);
    return n;
  };

  // previous marks, so the audit log can show what changed
  const before = new Map((await prisma.mark.findMany({
    where: { examId: exam.id, subjectId: subject.id, studentId: { in: b.rows.map((r) => r.studentId) } },
  })).map((m) => [m.studentId, m]));
  const show = (m: { theory: number | null; practical: number | null; absent: boolean } | undefined) => {
    if (!m) return '—';
    if (m.absent) return 'Absent';
    return subject.practicalFull > 0 ? `${m.theory ?? '—'} + ${m.practical ?? '—'}` : String(m.theory ?? '—');
  };
  const changes: Change[] = [];

  const ops: Prisma.PrismaPromise<unknown>[] = [];
  for (const r of b.rows) {
    const who = allowed.get(r.studentId);
    if (!who) throw badRequest('A student in the list does not belong to this class');
    const theory = num(r.theory, subject.theoryFull, 'Theory marks', who);
    const practical = subject.practicalFull > 0 ? num(r.practical, subject.practicalFull, 'Practical marks', who) : null;
    const absent = !!r.absent;
    const next = theory === null && practical === null && !absent ? undefined : { theory: absent ? null : theory, practical: absent ? null : practical, absent };
    const was = show(before.get(r.studentId));
    const now = show(next);
    if (was !== now) changes.push({ field: who, from: was, to: now });
    const where = { examId_studentId_subjectId: { examId: exam.id, studentId: r.studentId, subjectId: subject.id } };
    if (theory === null && practical === null && !absent) {
      ops.push(prisma.mark.deleteMany({ where: { examId: exam.id, studentId: r.studentId, subjectId: subject.id } }));
    } else {
      const data = { theory: absent ? null : theory, practical: absent ? null : practical, absent, enteredBy: user.name };
      ops.push(prisma.mark.upsert({
        where,
        update: data,
        create: { examId: exam.id, studentId: r.studentId, subjectId: subject.id, ...data },
      }));
    }
  }
  await prisma.$transaction(ops);
  if (changes.length) {
    await audit({
      user, req, action: before.size ? 'update' : 'create', entity: 'marks', entityId: exam.id,
      summary: `Marks for ${subject.title} — ${exam.title}: ${changes.length} student(s) changed`,
      changes,
    });
  }
  return { ok: true, saved: ops.length };
});
