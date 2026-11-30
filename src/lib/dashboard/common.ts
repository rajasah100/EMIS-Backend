import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import type { DashAlert, DashTone } from '@/shared/types';

/* ---------------- dates ---------------- */

/** Attendance dates are stored as plain dates (UTC midnight), the same way the attendance pages save them */
export const todayDate = () => new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
export const isSaturday = () => todayDate().getUTCDay() === 6;
export const daysAgo = (n: number) => new Date(Date.now() - n * 24 * 3600 * 1000);

export function startOfDay() { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }
export function startOfMonth(monthsBack = 0) {
  const d = startOfDay(); d.setDate(1); d.setMonth(d.getMonth() - monthsBack); return d;
}

export const currentYear = () => prisma.academicYear.findFirst({ where: { isCurrent: true } });

/* ---------------- formatting ---------------- */

export const rs = (n: number) => `Rs ${Math.round(n).toLocaleString('en-IN')}`;
export const count = (n: number) => n.toLocaleString('en-IN');
export const plural = (n: number, one: string, many = `${one}s`) => `${count(n)} ${n === 1 ? one : many}`;

/** Adds an alert only when there is something to report */
export function alertIf(list: DashAlert[], n: number, label: string, href: string, level: DashTone = 'warn') {
  if (n > 0) list.push({ label, href, level });
}

/* ---------------- students ---------------- */

/** Active students per program, biggest first */
export async function studentsPerProgram(where: Prisma.StudentWhereInput) {
  const groups = await prisma.student.groupBy({
    by: ['programId'], where: { ...where, status: 'active' }, _count: true,
  });
  const programs = await prisma.program.findMany({
    where: { id: { in: groups.map((g) => g.programId).filter((id): id is string => !!id) } },
    select: { id: true, title: true },
  });
  const title = new Map(programs.map((p) => [p.id, p.title]));
  return groups
    .map((g) => ({ label: (g.programId && title.get(g.programId)) || 'No program', value: g._count }))
    .sort((a, b) => b.value - a.value);
}

/** Present + late as a percentage of everything recorded today (null when nothing is marked yet) */
export async function attendanceToday(students: Prisma.StudentWhereInput, sessions: Prisma.AttendanceSessionWhereInput = {}) {
  const rows = await prisma.attendanceRecord.groupBy({
    by: ['status'], where: { session: { ...sessions, date: todayDate() }, student: students }, _count: true,
  });
  const recorded = rows.reduce((a, r) => a + r._count, 0);
  const attended = rows.filter((r) => r.status === 'present' || r.status === 'late').reduce((a, r) => a + r._count, 0);
  return { recorded, pct: recorded ? Math.round((attended / recorded) * 1000) / 10 : null };
}

/**
 * Students whose attendance over the last `days` days is below `threshold` %.
 * Needs at least 3 recorded classes, so one absence on day one does not raise an alarm.
 */
export async function lowAttendance(
  students: Prisma.StudentWhereInput,
  sessions: Prisma.AttendanceSessionWhereInput = {},
  { days = 30, threshold = 75 } = {},
) {
  const rows = await prisma.attendanceRecord.groupBy({
    by: ['studentId', 'status'],
    where: { session: { ...sessions, date: { gte: daysAgo(days) } }, student: { ...students, status: 'active' } },
    _count: true,
  });
  const per = new Map<string, { total: number; attended: number }>();
  for (const r of rows) {
    const p = per.get(r.studentId) ?? { total: 0, attended: 0 };
    p.total += r._count;
    if (r.status === 'present' || r.status === 'late') p.attended += r._count;
    per.set(r.studentId, p);
  }
  const all = [...per.entries()].map(([id, p]) => ({ id, pct: Math.round((p.attended / p.total) * 1000) / 10, total: p.total }));
  const average = all.length ? Math.round((all.reduce((a, s) => a + s.pct, 0) / all.length) * 10) / 10 : null;
  const low = all.filter((s) => s.total >= 3 && s.pct < threshold).sort((a, b) => a.pct - b.pct);
  return { low, average };
}

/** Names and programs for a list of student ids, kept in the given order */
export async function studentNames(ids: string[]) {
  const list = await prisma.student.findMany({
    where: { id: { in: ids } },
    select: { id: true, name: true, studentId: true, term: true, program: { select: { title: true } } },
  });
  const map = new Map(list.map((s) => [s.id, s]));
  return ids.map((id) => map.get(id)).filter((s): s is NonNullable<typeof s> => !!s);
}

/* ---------------- classes and exams ---------------- */

/**
 * Teaching assignments with no attendance taken today.
 * An assignment with a section only counts as marked when that section was marked.
 */
export async function classesToday(assignments: Prisma.TeachingAssignmentWhereInput) {
  const list = await prisma.teachingAssignment.findMany({
    where: assignments,
    include: {
      staff: { select: { name: true } },
      subject: { select: { id: true, title: true, term: true, program: { select: { id: true, title: true, system: true } } } },
    },
  });
  const sessions = await prisma.attendanceSession.findMany({
    where: { date: todayDate(), subjectId: { in: list.map((a) => a.subjectId) } },
    select: { subjectId: true, section: true },
  });
  return list.map((a) => ({
    ...a,
    marked: sessions.some((s) => s.subjectId === a.subjectId && (!a.section || s.section === a.section)),
  }));
}

/**
 * Recent exams (current academic year, or the last 180 days) where some marks are still missing.
 * Expected marks = active students in that program and term × subjects of that term.
 * Pass `subjectIds` to only count those subjects (a teacher's own).
 */
export async function examsMissingMarks(programs: Prisma.ProgramWhereInput, subjectIds?: string[]) {
  const year = await currentYear();
  const exams = await prisma.exam.findMany({
    where: {
      program: programs,
      OR: [
        ...(year ? [{ academicYearId: year.id }] : []),
        { startDate: { gte: daysAgo(180) } },
        { createdAt: { gte: daysAgo(180) } },
      ],
    },
    orderBy: { createdAt: 'desc' },
    take: 20,
    include: { program: { select: { title: true } } },
  });
  const out: { id: string; title: string; program: string; missing: number }[] = [];
  for (const e of exams) {
    const [students, subjects] = await Promise.all([
      prisma.student.count({ where: { programId: e.programId, term: e.term, status: 'active' } }),
      prisma.subject.findMany({
        where: { programId: e.programId, term: e.term, ...(subjectIds ? { id: { in: subjectIds } } : {}) },
        select: { id: true },
      }),
    ]);
    if (!students || !subjects.length) continue;
    const entered = await prisma.mark.count({ where: { examId: e.id, subjectId: { in: subjects.map((s) => s.id) } } });
    const missing = students * subjects.length - entered;
    if (missing > 0) out.push({ id: e.id, title: e.title, program: e.program.title, missing });
  }
  return out;
}

/* ---------------- fees ---------------- */

/** Money collected per month for the last `months` months, oldest first */
export async function feesByMonth(where: Prisma.FeeReceiptWhereInput, months = 6) {
  const from = startOfMonth(months - 1);
  const rows = await prisma.feeReceipt.findMany({
    where: { ...where, voided: false, date: { gte: from } }, select: { date: true, paid: true },
  });
  const buckets = Array.from({ length: months }, (_, i) => {
    const d = startOfMonth(months - 1 - i);
    return { key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleString('en-GB', { month: 'short' }), value: 0 };
  });
  for (const r of rows) {
    const b = buckets.find((x) => x.key === `${r.date.getFullYear()}-${r.date.getMonth()}`);
    if (b) b.value += Number(r.paid);
  }
  return buckets.map(({ label, value }) => ({ label, value: Math.round(value) }));
}

/** Money collected per day for the last `days` days, oldest first */
export async function feesByDay(where: Prisma.FeeReceiptWhereInput, days = 30) {
  const from = startOfDay(); from.setDate(from.getDate() - (days - 1));
  const rows = await prisma.feeReceipt.findMany({
    where: { ...where, voided: false, date: { gte: from } }, select: { date: true, paid: true },
  });
  const buckets = Array.from({ length: days }, (_, i) => {
    const d = new Date(from); d.setDate(from.getDate() + i);
    return { key: d.toDateString(), label: `${d.getDate()} ${d.toLocaleString('en-GB', { month: 'short' })}`, value: 0 };
  });
  for (const r of rows) {
    const b = buckets.find((x) => x.key === r.date.toDateString());
    if (b) b.value += Number(r.paid);
  }
  return buckets.map(({ label, value }) => ({ label, value: Math.round(value) }));
}

export async function feeTotals(where: Prisma.FeeReceiptWhereInput) {
  const base = { ...where, voided: false };
  const [today, month, receiptsToday] = await Promise.all([
    prisma.feeReceipt.aggregate({ where: { ...base, date: { gte: startOfDay() } }, _sum: { paid: true } }),
    prisma.feeReceipt.aggregate({ where: { ...base, date: { gte: startOfMonth() } }, _sum: { paid: true } }),
    prisma.feeReceipt.count({ where: { ...base, date: { gte: startOfDay() } } }),
  ]);
  return { today: Number(today._sum.paid ?? 0), month: Number(month._sum.paid ?? 0), receiptsToday };
}
