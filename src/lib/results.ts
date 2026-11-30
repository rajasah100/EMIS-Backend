import { GRADE_SCALES, division, gradeFor, scaleFor, type GradeScale } from '@/shared/constants';
import type { StudentResult, SubjectResult } from '@/shared/types';
import { prisma } from './prisma';
import { notFound } from './http';

type SubjectRow = {
  id: string; code: string; title: string; creditHours: number;
  theoryFull: number; theoryPass: number; practicalFull: number; practicalPass: number;
};
type MarkRow = { studentId: string; subjectId: string; theory: number | null; practical: number | null; absent: boolean };

/** One subject: passes only when theory (and practical, if any) reach their pass marks */
function subjectResult(s: SubjectRow, m: MarkRow | undefined, scale: GradeScale): SubjectResult {
  const full = s.theoryFull + s.practicalFull;
  if (!m) {
    return {
      subjectId: s.id, code: s.code, title: s.title, theoryFull: s.theoryFull, practicalFull: s.practicalFull,
      theory: null, practical: null, absent: false, total: 0, full, passed: false, entered: false,
      grade: '', gradePoint: 0,
    };
  }
  const theory = m.theory ?? 0;
  const practical = m.practical ?? 0;
  const passed = !m.absent
    && theory >= s.theoryPass
    && (s.practicalFull <= 0 || practical >= s.practicalPass);
  const total = m.absent ? 0 : theory + practical;
  const { grade, point } = gradeFor(full ? (total / full) * 100 : 0, passed, scale);
  return {
    subjectId: s.id, code: s.code, title: s.title, theoryFull: s.theoryFull, practicalFull: s.practicalFull,
    theory: m.theory, practical: m.practical, absent: m.absent,
    total, full, passed, entered: true, grade, gradePoint: point,
  };
}

/** Credit-weighted grade point average; subjects with no credit hours count as 1 */
function gpaOf(rows: SubjectResult[], subjects: SubjectRow[]) {
  const credit = new Map(subjects.map((s) => [s.id, s.creditHours > 0 ? s.creditHours : 1]));
  let points = 0;
  let credits = 0;
  for (const r of rows) {
    const c = credit.get(r.subjectId) ?? 1;
    points += r.gradePoint * c;
    credits += c;
  }
  return credits ? Math.round((points / credits) * 100) / 100 : 0;
}

/** Full ledger for an exam: every student who has at least one mark entered */
export async function examResults(examId: string, onlyStudentId?: string) {
  const exam = await prisma.exam.findUnique({
    where: { id: examId },
    include: {
      program: { select: { id: true, title: true, departmentId: true, level: true } },
      academicYear: { select: { id: true, name: true } },
    },
  });
  if (!exam) throw notFound('Exam not found');
  const scale = scaleFor(exam.program.level);

  const [subjects, marks] = await Promise.all([
    prisma.subject.findMany({
      where: { programId: exam.programId, term: exam.term },
      orderBy: [{ order: 'asc' }, { code: 'asc' }],
    }),
    prisma.mark.findMany({
      where: { examId, ...(onlyStudentId ? { studentId: onlyStudentId } : {}) },
      include: { student: { select: { id: true, name: true, studentId: true, rollNo: true, symbolNo: true } } },
    }),
  ]);

  const byStudent = new Map<string, { student: (typeof marks)[number]['student']; marks: Map<string, MarkRow> }>();
  for (const m of marks) {
    const entry = byStudent.get(m.studentId) ?? { student: m.student, marks: new Map() };
    entry.marks.set(m.subjectId, m);
    byStudent.set(m.studentId, entry);
  }

  const results: StudentResult[] = [...byStudent.values()].map(({ student, marks: sm }) => {
    const rows = subjects.map((s) => subjectResult(s, sm.get(s.id), scale));
    const total = rows.reduce((a, r) => a + r.total, 0);
    const full = rows.reduce((a, r) => a + r.full, 0);
    const percent = full ? Math.round((total / full) * 10000) / 100 : 0;
    const passed = rows.length > 0 && rows.every((r) => r.passed);
    return {
      studentId: student.id, code: student.studentId, name: student.name, rollNo: student.rollNo,
      symbolNo: student.symbolNo, subjects: rows, total, full, percent, passed,
      division: passed ? division(percent) : 'Fail', rank: null,
      gpa: gpaOf(rows, subjects), grade: gradeFor(percent, passed, scale).grade,
    };
  });

  // Rank passed students by total (ties share a rank)
  const ranked = results.filter((r) => r.passed).sort((a, b) => b.total - a.total);
  ranked.forEach((r, i) => {
    r.rank = i > 0 && ranked[i - 1].total === r.total ? ranked[i - 1].rank : i + 1;
  });

  results.sort((a, b) => (a.rollNo || a.code).localeCompare(b.rollNo || b.code, undefined, { numeric: true }));

  const passedCount = results.filter((r) => r.passed).length;
  return {
    exam,
    scale: { key: scale, name: GRADE_SCALES[scale].name },
    subjects,
    results,
    summary: {
      appeared: results.length,
      passed: passedCount,
      failed: results.length - passedCount,
      passRate: results.length ? Math.round((passedCount / results.length) * 1000) / 10 : 0,
    },
  };
}
