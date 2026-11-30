import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { authed } from '@/lib/http';
import { isCentral, programScope, receiptScope, studentScope } from '@/lib/scope';
import { staffScope } from '@/lib/staff';
import { dueRows } from '@/lib/dues';
import { examResults } from '@/lib/results';
import { leaveBalances } from '@/lib/leave';

/** Dashboard numbers — each role only gets the blocks it can use */
export const GET = authed('any', async (_req, { user }) => {
  const out: Record<string, unknown> = {};

  if (user.role === 'admin' || user.role === 'editor') {
    const [notices, programs, departments, staff, news, events, gallery, downloads, slides, messages, unread] =
      await Promise.all([
        prisma.notice.count(), prisma.program.count(), prisma.department.count(), prisma.staff.count(),
        prisma.post.count({ where: { type: 'news' } }), prisma.post.count({ where: { type: 'event' } }),
        prisma.galleryItem.count(), prisma.download.count(), prisma.slide.count(),
        prisma.message.count(), prisma.message.count({ where: { read: false } }),
      ]);
    out.website = { notices, programs, departments, staff, news, events, gallery, downloads, slides, messages, unread };
  }

  if (isCentral(user) || user.role === 'department') {
    const today = new Date(`${new Date().toISOString().slice(0, 10)}T00:00:00Z`);
    const sScope = studentScope(user);
    const [byGender, byStatus, teaching, nonTeaching, classesToday, staffMarkedToday, exams, todayRecords, pendingLeave, recentExams] = await Promise.all([
      prisma.student.groupBy({ by: ['gender'], where: { ...sScope, status: 'active' }, _count: true }),
      prisma.student.groupBy({ by: ['status'], where: sScope, _count: true }),
      prisma.staff.count({ where: { ...staffScope(user), type: 'teaching', status: 'active' } }),
      prisma.staff.count({ where: { ...staffScope(user), type: 'non_teaching', status: 'active' } }),
      prisma.attendanceSession.count({
        where: { date: today, ...(user.role === 'department' ? { program: { departmentId: user.departmentId } } : {}) },
      }),
      prisma.staffAttendance.count({ where: { date: today, staff: staffScope(user) } }),
      prisma.exam.count({ where: user.role === 'department' ? { program: { departmentId: user.departmentId } } : {} }),
      prisma.attendanceRecord.groupBy({ by: ['status'], where: { session: { date: today }, student: sScope }, _count: true }),
      prisma.leaveRequest.count({ where: { status: 'pending', staff: staffScope(user) } }),
      prisma.exam.findMany({
        where: { program: programScope(user), marks: { some: {} } },
        orderBy: [{ startDate: 'desc' }, { createdAt: 'desc' }],
        take: 4,
        select: { id: true },
      }),
    ]);
    const recorded = todayRecords.reduce((a, r) => a + r._count, 0);
    const attended = todayRecords.filter((r) => r.status === 'present' || r.status === 'late').reduce((a, r) => a + r._count, 0);
    const results = await Promise.all(recentExams.map(async ({ id }) => {
      const r = await examResults(id);
      return { id, title: r.exam.title, program: r.exam.program.title, term: r.exam.term, ...r.summary };
    }));
    out.emis = {
      students: Object.fromEntries(byGender.map((g) => [g.gender, g._count])),
      activeStudents: byGender.reduce((a, g) => a + g._count, 0),
      byStatus: Object.fromEntries(byStatus.map((g) => [g.status, g._count])),
      teaching,
      nonTeaching,
      classesToday,
      staffMarkedToday,
      exams,
      attendanceToday: recorded ? Math.round((attended / recorded) * 1000) / 10 : null,
      pendingLeave,
      recentExams: results,
    };
  }

  if (user.role === 'admin' || user.role === 'department') {
    const base: Prisma.FeeReceiptWhereInput = { ...receiptScope(user), voided: false };
    const startOfDay = new Date(); startOfDay.setHours(0, 0, 0, 0);
    const startOfMonth = new Date(startOfDay); startOfMonth.setDate(1);
    const [today, month, dues] = await Promise.all([
      prisma.feeReceipt.aggregate({ where: { ...base, date: { gte: startOfDay } }, _sum: { paid: true } }),
      prisma.feeReceipt.aggregate({ where: { ...base, date: { gte: startOfMonth } }, _sum: { paid: true } }),
      dueRows({ ...studentScope(user), status: 'active' }),
    ]);
    out.fees = {
      today: Number(today._sum.paid ?? 0),
      month: Number(month._sum.paid ?? 0),
      totalDue: Math.round(dues.reduce((a, r) => a + r.balance, 0) * 100) / 100,
      studentsWithDue: dues.length,
    };
  }

  if (user.role === 'teacher') {
    const assignments = user.staffId
      ? await prisma.teachingAssignment.count({ where: { staffId: user.staffId } })
      : 0;
    out.teacher = { assignments };
  }

  if (user.staffId) {
    const [balances, pending] = await Promise.all([
      leaveBalances(user.staffId),
      prisma.leaveRequest.count({ where: { staffId: user.staffId, status: 'pending' } }),
    ]);
    out.myLeave = { balances, pending };
  }

  return out;
});
