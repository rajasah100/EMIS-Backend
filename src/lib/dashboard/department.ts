import { prisma } from '@/lib/prisma';
import { dueRows } from '@/lib/dues';
import { receiptScope, studentScope } from '@/lib/scope';
import { staffScope } from '@/lib/staff';
import type { DashAlert, Dashboard, SessionUser } from '@/shared/types';
import {
  alertIf, classesToday, count, currentYear, feeTotals, feesByDay, isSaturday, lowAttendance, plural, rs, startOfMonth,
} from './common';

/** Department fee desk: money for its own faculty only */
export async function departmentDashboard(user: SessionUser): Promise<Dashboard> {
  const students = studentScope(user);
  const receipts = receiptScope(user);

  const [year, fees, dues, byDay, recent, voided, low, pendingLeave, classes] = await Promise.all([
    currentYear(),
    feeTotals(receipts),
    dueRows({ ...students, status: 'active' }),
    feesByDay(receipts),
    prisma.feeReceipt.findMany({
      where: receipts, orderBy: { date: 'desc' }, take: 6,
      select: { id: true, billNo: true, studentName: true, program: true, paid: true, date: true, voided: true },
    }),
    prisma.feeReceipt.count({ where: { ...receipts, voided: true, date: { gte: startOfMonth() } } }),
    lowAttendance(students),
    prisma.leaveRequest.count({ where: { status: 'pending', staff: staffScope(user) } }),
    isSaturday() ? Promise.resolve([]) : classesToday({ subject: { program: { departmentId: user.departmentId } } }),
  ]);

  const totalDue = dues.reduce((a, r) => a + r.balance, 0);
  const notMarked = classes.filter((c) => !c.marked).length;

  const alerts: DashAlert[] = [];
  alertIf(alerts, voided, `${plural(voided, 'receipt')} voided this month — check the reasons`, '/fees/receipts', 'info');
  alertIf(alerts, pendingLeave, `${plural(pendingLeave, 'leave request')} from your staff waiting`, '/emis/leave');
  alertIf(alerts, notMarked, `${plural(notMarked, 'class', 'classes')} not marked today`, '/emis/attendance');
  alertIf(alerts, low.low.length, `${plural(low.low.length, 'student')} below 75% attendance (30 days)`, '/emis/attendance/report', 'bad');

  return {
    role: user.role,
    year: year?.name ?? null,
    cards: [
      { label: 'Collected today', value: rs(fees.today), sub: plural(fees.receiptsToday, 'receipt'), href: '/fees/receipts' },
      { label: 'Collected this month', value: rs(fees.month), href: '/fees/receipts' },
      { label: 'Total due', value: rs(totalDue), tone: totalDue > 0 ? 'bad' : 'ok', href: '/fees/dues' },
      { label: 'Students with dues', value: count(dues.length), href: '/fees/dues' },
    ],
    charts: [
      { title: 'Daily collection — last 30 days', kind: 'columns', unit: 'rs', points: byDay, href: '/fees/receipts' },
    ],
    alerts,
    lists: [
      {
        title: 'Biggest dues',
        href: '/fees/dues',
        empty: 'Nobody owes anything. 🎉',
        rows: dues.slice(0, 10).map((d) => ({
          title: d.name, meta: `${d.code} · ${d.program}`, value: rs(d.balance), tone: 'bad',
          action: { label: 'Collect', href: `/fees/collect?student=${d.studentId}` },
        })),
      },
      {
        title: 'Latest receipts',
        href: '/fees/receipts',
        empty: 'No receipts yet.',
        rows: recent.map((r) => ({
          title: `${r.billNo} · ${r.studentName}`,
          meta: `${r.program || '—'} · ${r.date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}`,
          value: r.voided ? 'Voided' : rs(Number(r.paid)), tone: r.voided ? 'bad' : undefined, href: '/fees/receipts',
        })),
      },
    ],
    actions: [
      { label: 'Collect fee', href: '/fees/collect', primary: true },
      { label: 'Due list', href: '/fees/dues' },
      { label: 'Fee structure', href: '/fees/structure' },
      { label: 'Receipts', href: '/fees/receipts' },
    ],
  };
}
