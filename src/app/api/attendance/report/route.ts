import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { authed, badRequest, dayRange, query } from '@/lib/http';
import { assertClass } from '@/lib/scope';
import { summarise } from '@/lib/attendance';
import { staffScope } from '@/lib/staff';

/**
 * GET ?type=class&programId=&term=&section=&subjectId=&from=&to=  → per-student attendance %
 * GET ?type=staff&from=&to=                                        → per-staff attendance %
 */
export const GET = authed(['admin', 'emis', 'department', 'teacher'], async (req, { user }) => {
  const q = query(req);
  const range = dayRange(q.get('from'), q.get('to'));

  if (q.get('type') === 'staff') {
    if (user.role === 'teacher') throw badRequest('Teachers can only see class attendance');
    const staff = await prisma.staff.findMany({
      where: { ...staffScope(user), status: { in: ['active', 'on_leave'] } },
      select: { id: true, name: true, post: true },
      orderBy: [{ order: 'asc' }, { name: 'asc' }],
    });
    const grouped = await prisma.staffAttendance.groupBy({
      by: ['staffId', 'status'],
      where: { staffId: { in: staff.map((s) => s.id) }, ...(range ? { date: range } : {}) },
      _count: true,
    });
    return {
      rows: staff.map((s) => {
        const counts = Object.fromEntries(grouped.filter((g) => g.staffId === s.id).map((g) => [g.status, g._count]));
        return { id: s.id, name: s.name, sub: s.post, ...summarise(counts) };
      }),
    };
  }

  const programId = q.get('programId') || '';
  const term = Number(q.get('term'));
  const section = q.get('section') || '';
  const subjectId = q.get('subjectId') || null;
  if (!programId || !term) throw badRequest('Choose the program and semester/year');
  await assertClass(user, { programId, subjectId, section });

  const sessionWhere: Prisma.AttendanceSessionWhereInput = {
    programId, term,
    ...(section ? { section } : {}),
    ...(subjectId ? { subjectId } : {}),
    ...(range ? { date: range } : {}),
  };
  const [students, grouped, sessions] = await Promise.all([
    prisma.student.findMany({
      where: { programId, term, ...(section ? { section } : {}), status: 'active' },
      select: { id: true, name: true, rollNo: true, studentId: true },
      orderBy: [{ rollNo: 'asc' }, { name: 'asc' }],
    }),
    prisma.attendanceRecord.groupBy({
      by: ['studentId', 'status'],
      where: { session: sessionWhere },
      _count: true,
    }),
    prisma.attendanceSession.count({ where: sessionWhere }),
  ]);
  return {
    sessions,
    rows: students.map((s) => {
      const counts = Object.fromEntries(grouped.filter((g) => g.studentId === s.id).map((g) => [g.status, g._count]));
      return { id: s.id, name: s.name, sub: s.rollNo || s.studentId, ...summarise(counts) };
    }),
  };
});
