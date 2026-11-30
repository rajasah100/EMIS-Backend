import { prisma } from '@/lib/prisma';
import { leaveBalances } from '@/lib/leave';
import type { DashAlert, Dashboard, SessionUser } from '@/shared/types';
import {
  alertIf, classesToday, count, currentYear, examsMissingMarks, isSaturday, lowAttendance, plural, studentNames,
} from './common';

/** Teacher: today's classes and what is still pending, only for the subjects assigned to them */
export async function teacherDashboard(user: SessionUser): Promise<Dashboard> {
  const staffId = user.staffId ?? '__none__';
  const [year, classes] = await Promise.all([currentYear(), classesToday({ staffId })]);
  const subjectIds = [...new Set(classes.map((c) => c.subjectId))];
  const programIds = [...new Set(classes.map((c) => c.subject.program.id))];
  const mySessions = { subjectId: { in: subjectIds } };

  const [attendance, missing, balances, pendingLeave] = await Promise.all([
    lowAttendance({}, mySessions),
    subjectIds.length ? examsMissingMarks({ id: { in: programIds } }, subjectIds) : Promise.resolve([]),
    user.staffId ? leaveBalances(user.staffId) : Promise.resolve([]),
    user.staffId ? prisma.leaveRequest.count({ where: { staffId: user.staffId, status: 'pending' } }) : Promise.resolve(0),
  ]);
  const lowList = await studentNames(attendance.low.slice(0, 10).map((s) => s.id));
  const pctOf = new Map(attendance.low.map((s) => [s.id, s.pct]));

  const saturday = isSaturday();
  const marked = classes.filter((c) => c.marked).length;
  const casual = balances.find((b) => /casual/i.test(b.name)) ?? balances.find((b) => b.allowed > 0);

  const alerts: DashAlert[] = [];
  if (!user.staffId) {
    alerts.push({ label: 'Your login is not linked to a staff record — ask the admin to link it', href: '/account', level: 'bad' });
  } else if (!classes.length) {
    alerts.push({ label: 'No subjects are assigned to you yet — ask the EMIS officer', href: '/emis/attendance', level: 'info' });
  }
  if (!saturday) {
    alertIf(alerts, classes.length - marked, `${plural(classes.length - marked, 'class', 'classes')} not marked today`, '/emis/attendance');
  }
  for (const e of missing) {
    alerts.push({ label: `${e.title} (${e.program}): ${plural(e.missing, 'mark')} not entered`, href: `/emis/exams/${e.id}`, level: 'warn' });
  }
  alertIf(alerts, attendance.low.length, `${plural(attendance.low.length, 'student')} below 75% in your subjects`, '/emis/attendance/report', 'bad');
  alertIf(alerts, pendingLeave, `Your ${plural(pendingLeave, 'leave request')} waiting for approval`, '/emis/leave', 'info');

  const termName = (c: (typeof classes)[number]) => `${c.subject.program.system === 'semester' ? 'Semester' : 'Year'} ${c.subject.term}`;

  return {
    role: user.role,
    year: year?.name ?? null,
    cards: [
      { label: 'My subjects', value: count(subjectIds.length), sub: plural(programIds.length, 'program') },
      {
        label: 'Classes marked today', value: saturday ? '—' : `${marked} / ${classes.length}`,
        sub: saturday ? 'Saturday — no classes' : marked === classes.length && classes.length ? 'All done' : 'Take attendance',
        tone: saturday || !classes.length ? undefined : marked === classes.length ? 'ok' : 'warn', href: '/emis/attendance',
      },
      {
        label: 'My students’ attendance', value: attendance.average === null ? '—' : `${attendance.average}%`,
        sub: 'average, last 30 days', tone: attendance.average !== null && attendance.average < 75 ? 'warn' : undefined,
        href: '/emis/attendance/report',
      },
      {
        label: 'Leave left', value: casual ? `${casual.left} days` : '—', sub: casual ? casual.name : 'No leave quota set', href: '/emis/leave',
      },
    ],
    charts: [],
    alerts,
    lists: [
      {
        title: saturday ? 'My subjects' : 'My classes today',
        href: '/emis/attendance',
        empty: 'No subjects assigned yet.',
        rows: classes.map((c) => ({
          title: c.subject.title,
          meta: `${c.subject.program.title} · ${termName(c)}${c.section ? ` · Section ${c.section}` : ''}`,
          value: c.marked ? '✓ Marked' : undefined,
          tone: c.marked ? 'ok' : undefined,
          action: c.marked || saturday ? undefined : { label: 'Take attendance', href: '/emis/attendance' },
        })),
      },
      {
        title: 'Students below 75% attendance',
        href: '/emis/attendance/report',
        empty: 'Everyone is above 75%. 👍',
        rows: lowList.map((s) => ({
          title: s.name, meta: `${s.studentId} · ${s.program?.title ?? ''}`, value: `${pctOf.get(s.id)}%`, tone: 'bad',
        })),
      },
    ],
    actions: [
      { label: 'Take attendance', href: '/emis/attendance', primary: true },
      { label: 'Enter marks', href: '/emis/exams' },
      { label: 'Attendance report', href: '/emis/attendance/report' },
      { label: 'Apply for leave', href: '/emis/leave' },
    ],
  };
}
