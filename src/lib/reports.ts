import type { ReportTable, SessionUser } from '@/shared/types';
import { label } from '@/shared/constants';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from './prisma';
import { badRequest, forbidden } from './http';
import { programScope, studentScope } from './scope';
import { staffScope } from './staff';
import { examResults } from './results';
import { balances } from './dues';
import { leaveYear } from './leave';

type Row = (string | number)[];
const GENDER_COLS = ['Male', 'Female', 'Other', 'Total'];

/** Pivot gender counts: key → [male, female, other, total] */
function genderPivot<K extends string>(groups: { key: K; gender: string; count: number }[]) {
  const map = new Map<K, number[]>();
  for (const g of groups) {
    const row = map.get(g.key) ?? [0, 0, 0, 0];
    const i = g.gender === 'male' ? 0 : g.gender === 'female' ? 1 : 2;
    row[i] += g.count;
    row[3] += g.count;
    map.set(g.key, row);
  }
  return map;
}

function totalRow(rows: Row[], labelCols: number): Row {
  const width = rows[0]?.length ?? labelCols;
  const out: Row = Array.from({ length: width }, (_, i) => (i === 0 ? 'Total' : i < labelCols ? '' : 0));
  for (const r of rows) for (let i = labelCols; i < width; i += 1) out[i] = Number(out[i]) + Number(r[i] || 0);
  return out;
}

async function studentsBy(
  u: SessionUser,
  field: 'ethnicity' | 'district' | 'disabilityType' | 'scholarship' | 'batch' | 'province',
  where: Prisma.StudentWhereInput,
) {
  const groups = await prisma.student.groupBy({
    by: [field, 'gender'],
    where: { ...studentScope(u), ...where },
    _count: true,
  });
  return groups.map((g) => ({ key: String(g[field] || 'Not recorded'), gender: g.gender, count: g._count }));
}

export const REPORTS: Record<string, { title: string; roles: SessionUser['role'][] }> = {
  enrollment: { title: 'Enrollment by program and semester/year', roles: ['admin', 'emis', 'department'] },
  ethnicity: { title: 'Enrollment by caste/ethnicity', roles: ['admin', 'emis', 'department'] },
  district: { title: 'Enrollment by permanent address', roles: ['admin', 'emis', 'department'] },
  disability: { title: 'Students with disability', roles: ['admin', 'emis', 'department'] },
  scholarship: { title: 'Scholarship recipients', roles: ['admin', 'emis', 'department'] },
  status: { title: 'Students by batch and status', roles: ['admin', 'emis', 'department'] },
  staff: { title: 'Teachers and staff by type and employment', roles: ['admin', 'emis'] },
  qualification: { title: 'Teachers and staff by qualification', roles: ['admin', 'emis'] },
  exams: { title: 'Examination pass rates', roles: ['admin', 'emis', 'department'] },
  attendance: { title: 'Monthly student attendance', roles: ['admin', 'emis', 'department'] },
  fees: { title: 'Monthly fee collection', roles: ['admin'] },
  dues: { title: 'Fee dues by program and semester/year', roles: ['admin', 'department'] },
  leave: { title: 'Staff leave taken this year', roles: ['admin', 'emis', 'department'] },
};

export async function buildReport(kind: string, u: SessionUser, q: URLSearchParams): Promise<ReportTable> {
  const meta = REPORTS[kind];
  if (!meta) throw badRequest(`Unknown report: ${kind}`);
  if (!meta.roles.includes(u.role)) throw forbidden();
  const status = (q.get('status') || 'active') as Prisma.StudentWhereInput['status'];
  const statusWhere: Prisma.StudentWhereInput = q.get('status') === 'all' ? {} : { status };
  const statusNote = q.get('status') === 'all' ? 'All students' : `Students with status: ${label(String(status))}`;

  switch (kind) {
    case 'enrollment': {
      const groups = await prisma.student.groupBy({
        by: ['programId', 'term', 'gender'],
        where: { ...studentScope(u), ...statusWhere },
        _count: true,
      });
      const programs = await prisma.program.findMany({ select: { id: true, title: true, order: true } });
      const name = new Map(programs.map((p) => [p.id, p]));
      const pivot = genderPivot(groups.map((g) => ({
        key: `${g.programId ?? ''}|${g.term}`, gender: g.gender, count: g._count,
      })));
      const rows: Row[] = [...pivot.entries()]
        .map(([key, counts]) => {
          const [pid, term] = key.split('|');
          return { p: name.get(pid), term: Number(term), counts };
        })
        .sort((a, b) => (a.p?.order ?? 999) - (b.p?.order ?? 999) || (a.p?.title ?? '').localeCompare(b.p?.title ?? '') || a.term - b.term)
        .map(({ p, term, counts }) => [p?.title ?? 'No program', term, ...counts]);
      if (rows.length) rows.push(totalRow(rows, 2));
      return { title: meta.title, columns: ['Program', 'Semester/Year', ...GENDER_COLS], rows, note: statusNote };
    }

    case 'ethnicity':
    case 'disability':
    case 'scholarship': {
      const field = kind === 'disability' ? 'disabilityType' : kind;
      const where: Prisma.StudentWhereInput = { ...statusWhere };
      if (kind === 'disability') where.disability = true;
      if (kind === 'scholarship') where.scholarship = { not: 'none' };
      const pivot = genderPivot(await studentsBy(u, field, where));
      const rows: Row[] = [...pivot.entries()].sort((a, b) => b[1][3] - a[1][3])
        .map(([key, counts]) => [kind === 'scholarship' ? label(key) : key, ...counts]);
      if (rows.length) rows.push(totalRow(rows, 1));
      const first = { ethnicity: 'Caste/ethnicity', disability: 'Disability type', scholarship: 'Scholarship' }[kind];
      return { title: meta.title, columns: [first, ...GENDER_COLS], rows, note: statusNote };
    }

    case 'district': {
      const groups = await prisma.student.groupBy({
        by: ['province', 'district', 'gender'],
        where: { ...studentScope(u), ...statusWhere },
        _count: true,
      });
      const pivot = genderPivot(groups.map((g) => ({
        key: `${g.province || 'Not recorded'}|${g.district || 'Not recorded'}`, gender: g.gender, count: g._count,
      })));
      const rows: Row[] = [...pivot.entries()].sort((a, b) => a[0].localeCompare(b[0]))
        .map(([key, counts]) => [...key.split('|'), ...counts]);
      if (rows.length) rows.push(totalRow(rows, 2));
      return { title: meta.title, columns: ['Province', 'District', ...GENDER_COLS], rows, note: statusNote };
    }

    case 'status': {
      const groups = await prisma.student.groupBy({ by: ['batch', 'status'], where: studentScope(u), _count: true });
      const statuses = ['active', 'graduated', 'dropout', 'transferred', 'suspended'];
      const map = new Map<string, number[]>();
      for (const g of groups) {
        const row = map.get(g.batch || 'Not recorded') ?? Array(statuses.length + 1).fill(0);
        row[statuses.indexOf(g.status)] += g._count;
        row[statuses.length] += g._count;
        map.set(g.batch || 'Not recorded', row);
      }
      const rows: Row[] = [...map.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([k, v]) => [k, ...v]);
      if (rows.length) rows.push(totalRow(rows, 1));
      return { title: meta.title, columns: ['Batch', ...statuses.map(label), 'Total'], rows };
    }

    case 'staff': {
      const groups = await prisma.staff.groupBy({
        by: ['type', 'employment', 'gender'],
        where: { ...staffScope(u), status: { in: ['active', 'on_leave'] } },
        _count: true,
      });
      const pivot = genderPivot(groups.map((g) => ({ key: `${g.type}|${g.employment}`, gender: g.gender, count: g._count })));
      const rows: Row[] = [...pivot.entries()].sort((a, b) => a[0].localeCompare(b[0]))
        .map(([key, counts]) => [...key.split('|').map(label), ...counts]);
      if (rows.length) rows.push(totalRow(rows, 2));
      return { title: meta.title, columns: ['Type', 'Employment', ...GENDER_COLS], rows, note: 'Active and on-leave staff' };
    }

    case 'qualification': {
      const groups = await prisma.staff.groupBy({
        by: ['qualificationLevel', 'type', 'gender'],
        where: { ...staffScope(u), status: { in: ['active', 'on_leave'] } },
        _count: true,
      });
      const pivot = genderPivot(groups.map((g) => ({
        key: `${g.qualificationLevel || 'Not recorded'}|${g.type}`, gender: g.gender, count: g._count,
      })));
      const rows: Row[] = [...pivot.entries()].sort((a, b) => a[0].localeCompare(b[0]))
        .map(([key, counts]) => { const [lvl, type] = key.split('|'); return [lvl, label(type), ...counts]; });
      if (rows.length) rows.push(totalRow(rows, 2));
      return { title: meta.title, columns: ['Qualification', 'Type', ...GENDER_COLS], rows, note: 'Active and on-leave staff' };
    }

    case 'exams': {
      const where: Prisma.ExamWhereInput = { program: programScope(u), marks: { some: {} } };
      if (q.get('academicYearId')) where.academicYearId = q.get('academicYearId')!;
      const exams = await prisma.exam.findMany({ where, orderBy: [{ startDate: 'desc' }, { createdAt: 'desc' }], take: 60 });
      const rows: Row[] = [];
      for (const exam of exams) {
        const r = await examResults(exam.id);
        rows.push([exam.title, r.exam.program.title, exam.term, r.exam.academicYear?.name ?? '—',
          r.summary.appeared, r.summary.passed, r.summary.failed, `${r.summary.passRate}%`]);
      }
      return {
        title: meta.title,
        columns: ['Exam', 'Program', 'Sem/Year', 'Academic year', 'Appeared', 'Passed', 'Failed', 'Pass rate'],
        rows,
      };
    }

    case 'attendance': {
      const month = q.get('month') || new Date().toISOString().slice(0, 7);
      if (!/^\d{4}-\d{2}$/.test(month)) throw badRequest('Month must look like 2026-09');
      const from = new Date(`${month}-01T00:00:00Z`);
      const to = new Date(from); to.setUTCMonth(to.getUTCMonth() + 1);
      const sessions = await prisma.attendanceSession.findMany({
        where: { date: { gte: from, lt: to }, program: programScope(u) },
        select: { programId: true, term: true, program: { select: { title: true } }, records: { select: { status: true } } },
      });
      const map = new Map<string, { title: string; term: number; classes: number; present: number; late: number; absent: number; leave: number }>();
      for (const s of sessions) {
        const key = `${s.programId}|${s.term}`;
        const row = map.get(key) ?? { title: s.program.title, term: s.term, classes: 0, present: 0, late: 0, absent: 0, leave: 0 };
        row.classes += 1;
        for (const r of s.records) row[r.status] += 1;
        map.set(key, row);
      }
      const rows: Row[] = [...map.values()].sort((a, b) => a.title.localeCompare(b.title) || a.term - b.term).map((r) => {
        const total = r.present + r.late + r.absent + r.leave;
        return [r.title, r.term, r.classes, r.present, r.late, r.absent, r.leave,
          total ? `${(((r.present + r.late) / total) * 100).toFixed(1)}%` : '—'];
      });
      return {
        title: `${meta.title} — ${month}`,
        columns: ['Program', 'Sem/Year', 'Classes taken', 'Present', 'Late', 'Absent', 'Leave', 'Attendance %'],
        rows,
      };
    }

    case 'fees': {
      const since = new Date(); since.setMonth(since.getMonth() - 11, 1); since.setHours(0, 0, 0, 0);
      const receipts = await prisma.feeReceipt.findMany({
        where: { voided: false, date: { gte: since } },
        select: { date: true, paid: true, departmentName: true },
      });
      const map = new Map<string, { count: number; amount: number }>();
      for (const r of receipts) {
        const key = `${r.date.toISOString().slice(0, 7)}|${r.departmentName || 'Campus'}`;
        const row = map.get(key) ?? { count: 0, amount: 0 };
        row.count += 1;
        row.amount += Number(r.paid);
        map.set(key, row);
      }
      const rows: Row[] = [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]))
        .map(([key, v]) => [...key.split('|'), v.count, Math.round(v.amount * 100) / 100]);
      if (rows.length) rows.push(totalRow(rows, 2));
      return { title: meta.title, columns: ['Month', 'Department', 'Receipts', 'Collected (Rs.)'], rows, note: 'Last 12 months, voided receipts excluded' };
    }

    case 'dues': {
      const where: Prisma.StudentWhereInput = { ...studentScope(u), ...statusWhere };
      const [map, students] = await Promise.all([
        balances(where),
        prisma.student.findMany({ where, select: { id: true, term: true, program: { select: { title: true, order: true } } } }),
      ]);
      const groups = new Map<string, { title: string; order: number; term: number; students: number; charged: number; credited: number; due: number; owing: number }>();
      for (const s of students) {
        const b = map.get(s.id);
        if (!b) continue;
        const key = `${s.program?.title ?? 'No program'}|${s.term}`;
        const g = groups.get(key) ?? { title: s.program?.title ?? 'No program', order: s.program?.order ?? 999, term: s.term, students: 0, charged: 0, credited: 0, due: 0, owing: 0 };
        g.students += 1;
        g.charged += b.charged;
        g.credited += b.credited;
        if (b.balance > 0) { g.due += b.balance; g.owing += 1; }
        groups.set(key, g);
      }
      const r2 = (n: number) => Math.round(n * 100) / 100;
      const rows: Row[] = [...groups.values()]
        .sort((a, b) => a.order - b.order || a.title.localeCompare(b.title) || a.term - b.term)
        .map((g) => [g.title, g.term, g.students, r2(g.charged), r2(g.credited), g.owing, r2(g.due)]);
      if (rows.length) rows.push(totalRow(rows, 2));
      return {
        title: meta.title,
        columns: ['Program', 'Sem/Year', 'Students billed', 'Charged (Rs.)', 'Paid + waived (Rs.)', 'Students owing', 'Due (Rs.)'],
        rows,
        note: `${statusNote}. Due = fee charges − (paid + scholarship + rebate) on unvoided receipts; advances are not netted against other students' dues.`,
      };
    }

    case 'leave': {
      const year = await leaveYear();
      const [types, taken] = await Promise.all([
        prisma.leaveType.findMany({ orderBy: [{ order: 'asc' }, { name: 'asc' }] }),
        prisma.leaveRequest.groupBy({
          by: ['staffId', 'leaveTypeId'],
          where: { status: 'approved', fromDate: { gte: year.from, lte: year.to }, staff: staffScope(u) },
          _sum: { days: true },
        }),
      ]);
      const staff = await prisma.staff.findMany({
        where: { id: { in: [...new Set(taken.map((t) => t.staffId))] } },
        select: { id: true, name: true, post: true },
        orderBy: { name: 'asc' },
      });
      const rows: Row[] = staff.map((s) => {
        const days = types.map((t) => taken.find((x) => x.staffId === s.id && x.leaveTypeId === t.id)?._sum.days ?? 0);
        return [s.name, s.post, ...days, days.reduce((a, d) => a + d, 0)];
      });
      if (rows.length) rows.push(totalRow(rows, 2));
      return {
        title: `${meta.title} (${year.name})`,
        columns: ['Name', 'Post', ...types.map((t) => (t.daysPerYear ? `${t.name} (of ${t.daysPerYear})` : t.name)), 'Total days'],
        rows,
        note: 'Approved leave only, in working days (Saturdays not counted)',
      };
    }

    default:
      throw badRequest(`Unknown report: ${kind}`);
  }
}
