import { prisma } from '@/lib/prisma';
import { dueRows } from '@/lib/dues';
import { examResults } from '@/lib/results';
import type { DashAlert, Dashboard, SessionUser } from '@/shared/types';
import {
  alertIf, attendanceToday, classesToday, count, currentYear, examsMissingMarks, feeTotals, feesByMonth,
  isSaturday, lowAttendance, plural, rs, studentsPerProgram,
} from './common';

/** Campus Chief: the whole campus at a glance */
export async function adminDashboard(user: SessionUser): Promise<Dashboard> {
  const [year, gender, teaching, nonTeaching, attendance, fees, dues, byMonth, perProgram, classes, missing, low,
    pendingLeave, unread, latestExams] = await Promise.all([
    currentYear(),
    prisma.student.groupBy({ by: ['gender'], where: { status: 'active' }, _count: true }),
    prisma.staff.count({ where: { type: 'teaching', status: 'active' } }),
    prisma.staff.count({ where: { type: 'non_teaching', status: 'active' } }),
    attendanceToday({}),
    feeTotals({}),
    dueRows({ status: 'active' }),
    feesByMonth({}),
    studentsPerProgram({}),
    isSaturday() ? Promise.resolve([]) : classesToday({}),
    examsMissingMarks({}),
    lowAttendance({}),
    prisma.leaveRequest.count({ where: { status: 'pending' } }),
    prisma.message.count({ where: { read: false } }),
    prisma.exam.findMany({
      where: { marks: { some: {} } }, orderBy: [{ startDate: 'desc' }, { createdAt: 'desc' }], take: 4, select: { id: true },
    }),
  ]);

  const g = Object.fromEntries(gender.map((x) => [x.gender, x._count]));
  const active = gender.reduce((a, x) => a + x._count, 0);
  const totalDue = dues.reduce((a, r) => a + r.balance, 0);
  const results = await Promise.all(latestExams.map(async ({ id }) => {
    const r = await examResults(id);
    return { id, title: r.exam.title, program: r.exam.program.title, ...r.summary };
  }));
  const latest = results[0];
  const notMarked = classes.filter((c) => !c.marked).length;

  const alerts: DashAlert[] = [];
  alertIf(alerts, pendingLeave, `${plural(pendingLeave, 'leave request')} waiting for approval`, '/emis/leave');
  alertIf(alerts, notMarked, `${plural(notMarked, 'class', 'classes')} not marked today`, '/emis/attendance');
  alertIf(alerts, missing.length, `${plural(missing.length, 'exam')} with marks still missing`, '/emis/exams');
  alertIf(alerts, low.low.length, `${plural(low.low.length, 'student')} below 75% attendance (30 days)`, '/emis/attendance/report', 'bad');
  alertIf(alerts, unread, `${plural(unread, 'unread message')} from the website`, '/messages', 'info');

  return {
    role: user.role,
    year: year?.name ?? null,
    cards: [
      { label: 'Active students', value: count(active), sub: `${count(g.female || 0)} female · ${count(g.male || 0)} male`, href: '/emis/students' },
      { label: 'Teachers', value: count(teaching), sub: `${plural(nonTeaching, 'non-teaching staff', 'non-teaching staff')}`, href: '/emis/staff' },
      {
        label: 'Attendance today', value: attendance.pct === null ? '—' : `${attendance.pct}%`,
        sub: attendance.recorded ? `${plural(attendance.recorded, 'student')} marked` : 'Not marked yet',
        tone: attendance.pct !== null && attendance.pct < 75 ? 'warn' : undefined, href: '/emis/attendance/report',
      },
      { label: 'Fees this month', value: rs(fees.month), sub: `${rs(fees.today)} today`, href: '/fees/receipts' },
      { label: 'Fees due', value: rs(totalDue), sub: `from ${plural(dues.length, 'student')}`, tone: totalDue > 0 ? 'bad' : 'ok', href: '/fees/dues' },
      {
        label: 'Latest pass rate', value: latest ? `${latest.passRate}%` : '—', sub: latest ? latest.title : 'No results yet',
        href: latest ? `/emis/exams/${latest.id}/results` : '/emis/exams',
      },
    ],
    charts: [
      { title: 'Fee collection — last 6 months', kind: 'columns', unit: 'rs', points: byMonth, href: '/fees/receipts' },
      { title: 'Students per program', kind: 'bars', points: perProgram, href: '/emis/students' },
    ],
    alerts,
    lists: [{
      title: 'Latest exam results',
      href: '/emis/exams',
      empty: 'No marks entered yet.',
      rows: results.map((r) => ({
        title: r.title, meta: `${r.program} · ${r.passed}/${r.appeared} passed`, value: `${r.passRate}%`,
        tone: r.passRate >= 60 ? 'ok' : r.passRate >= 40 ? 'warn' : 'bad', href: `/emis/exams/${r.id}/results`,
      })),
    }],
    actions: [
      { label: '+ New student', href: '/emis/students/new', primary: true },
      { label: 'Collect fee', href: '/fees/collect' },
      { label: 'EMIS reports', href: '/emis/reports' },
      { label: 'Website settings', href: '/settings' },
    ],
  };
}
