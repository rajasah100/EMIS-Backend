import { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import type { DashAlert, Dashboard, SessionUser } from '@/shared/types';
import {
  alertIf, attendanceToday, classesToday, count, currentYear, daysAgo, examsMissingMarks, isSaturday,
  lowAttendance, plural, studentsPerProgram,
} from './common';

const active: Prisma.StudentWhereInput = { status: 'active' };

/** EMIS officer: complete records and ready reports */
export async function emisDashboard(user: SessionUser): Promise<Dashboard> {
  const year = await currentYear();
  const sessionStart = year?.startDate ?? daysAgo(365);

  const [students, admitted, teaching, nonTeaching, attendance, noTuReg, noDob, noPhoto, perProgram, byEthnicity,
    classes, missing, low, recent] = await Promise.all([
    prisma.student.count({ where: active }),
    prisma.student.count({ where: { ...active, admissionDate: { gte: sessionStart } } }),
    prisma.staff.count({ where: { type: 'teaching', status: 'active' } }),
    prisma.staff.count({ where: { type: 'non_teaching', status: 'active' } }),
    attendanceToday({}),
    // +2 students are registered with NEB, so the TU number only applies from Bachelor up
    prisma.student.count({ where: { ...active, tuRegNo: '', program: { level: { not: '+2' } } } }),
    prisma.student.count({ where: { ...active, dateOfBirth: null } }),
    prisma.student.count({ where: { ...active, photo: { equals: Prisma.AnyNull } } }),
    studentsPerProgram({}),
    prisma.student.groupBy({ by: ['ethnicity'], where: active, _count: true }),
    isSaturday() ? Promise.resolve([]) : classesToday({}),
    examsMissingMarks({}),
    lowAttendance({}),
    prisma.student.findMany({
      where: active, orderBy: { createdAt: 'desc' }, take: 6,
      select: { id: true, name: true, studentId: true, term: true, createdAt: true, program: { select: { title: true } } },
    }),
  ]);

  // a record is "incomplete" when any of the fields reports need is missing
  const incomplete = await prisma.student.count({
    where: {
      ...active,
      OR: [
        { dateOfBirth: null },
        { photo: { equals: Prisma.AnyNull } },
        { tuRegNo: '', program: { level: { not: '+2' } } },
        { ethnicity: '' },
        { district: '' },
      ],
    },
  });
  const notMarked = classes.filter((c) => !c.marked).length;

  const alerts: DashAlert[] = [];
  alertIf(alerts, noTuReg, `${plural(noTuReg, 'student')} without a TU registration number`, '/emis/students');
  alertIf(alerts, noDob, `${plural(noDob, 'student')} without a date of birth (needed for online results)`, '/emis/students', 'bad');
  alertIf(alerts, noPhoto, `${plural(noPhoto, 'student')} without a photo`, '/emis/students', 'info');
  alertIf(alerts, notMarked, `${plural(notMarked, 'class', 'classes')} not marked today`, '/emis/attendance');
  alertIf(alerts, missing.length, `${plural(missing.length, 'exam')} with marks still missing`, '/emis/exams');
  alertIf(alerts, low.low.length, `${plural(low.low.length, 'student')} below 75% attendance (30 days)`, '/emis/attendance/report', 'bad');

  return {
    role: user.role,
    year: year?.name ?? null,
    cards: [
      { label: 'Active students', value: count(students), href: '/emis/students' },
      { label: 'New this session', value: count(admitted), sub: year ? `since the start of ${year.name}` : 'last 12 months', href: '/emis/students' },
      { label: 'Teachers and staff', value: count(teaching + nonTeaching), sub: `${count(teaching)} teaching · ${count(nonTeaching)} non-teaching`, href: '/emis/staff' },
      {
        label: 'Attendance today', value: attendance.pct === null ? '—' : `${attendance.pct}%`,
        sub: attendance.recorded ? `${plural(attendance.recorded, 'student')} marked` : 'Not marked yet', href: '/emis/attendance/report',
      },
      {
        label: 'Incomplete records', value: count(incomplete), sub: incomplete ? 'missing DOB, photo, TU no. or address' : 'All records complete',
        tone: incomplete ? 'warn' : 'ok', href: '/emis/students',
      },
    ],
    charts: [
      { title: 'Students per program', kind: 'bars', points: perProgram, href: '/emis/reports' },
      {
        title: 'Students by caste / ethnicity', kind: 'bars', href: '/emis/reports',
        points: byEthnicity.map((e) => ({ label: e.ethnicity || 'Not recorded', value: e._count })).sort((a, b) => b.value - a.value),
      },
    ],
    alerts,
    lists: [{
      title: 'Recently added students',
      href: '/emis/students',
      empty: 'No students yet.',
      rows: recent.map((s) => ({
        title: s.name, meta: `${s.studentId} · ${s.program?.title ?? 'No program'}`,
        value: s.createdAt.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), href: `/emis/students/${s.id}`,
      })),
    }],
    actions: [
      { label: '+ New student', href: '/emis/students/new', primary: true },
      { label: 'Import CSV', href: '/emis/students/import' },
      { label: 'Promote / graduate', href: '/emis/promote' },
      { label: 'EMIS reports', href: '/emis/reports' },
    ],
  };
}
