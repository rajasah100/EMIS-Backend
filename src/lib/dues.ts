import type { DueRow, FeeBalance } from '@/shared/types';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from './prisma';

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * Balance per student = Σ charges − Σ (paid + scholarship + rebate) on unvoided receipts.
 * Positive = due, negative = advance. Students with neither charges nor receipts are left out.
 */
export async function balances(students: Prisma.StudentWhereInput) {
  const [charges, receipts] = await Promise.all([
    prisma.feeCharge.groupBy({ by: ['studentId'], where: { student: students }, _sum: { amount: true } }),
    prisma.feeReceipt.groupBy({
      by: ['studentId'],
      where: { voided: false, studentId: { not: null }, student: students },
      _sum: { paid: true, scholarship: true, rebate: true },
    }),
  ]);
  const out = new Map<string, FeeBalance>();
  const row = (id: string) => out.get(id) ?? { charged: 0, credited: 0, balance: 0 };
  for (const c of charges) {
    const r = row(c.studentId);
    r.charged = round(r.charged + Number(c._sum.amount ?? 0));
    out.set(c.studentId, r);
  }
  for (const p of receipts) {
    if (!p.studentId) continue;
    const r = row(p.studentId);
    r.credited = round(r.credited + Number(p._sum.paid ?? 0) + Number(p._sum.scholarship ?? 0) + Number(p._sum.rebate ?? 0));
    out.set(p.studentId, r);
  }
  for (const r of out.values()) r.balance = round(r.charged - r.credited);
  return out;
}

export async function balanceOf(studentId: string): Promise<FeeBalance> {
  return (await balances({ id: studentId })).get(studentId) ?? { charged: 0, credited: 0, balance: 0 };
}

/** Students who owe at least `min` rupees, biggest dues first */
export async function dueRows(students: Prisma.StudentWhereInput, min = 0.01): Promise<DueRow[]> {
  const map = await balances(students);
  const ids = [...map.entries()].filter(([, b]) => b.balance >= min).map(([id]) => id);
  if (!ids.length) return [];
  const list = await prisma.student.findMany({
    where: { id: { in: ids } },
    select: {
      id: true, studentId: true, name: true, term: true, section: true, rollNo: true, phone: true, guardianPhone: true,
      program: { select: { title: true } },
    },
  });
  return list
    .map((s) => ({
      studentId: s.id, code: s.studentId, name: s.name, program: s.program?.title ?? '', term: s.term,
      section: s.section, rollNo: s.rollNo, phone: s.phone, guardianPhone: s.guardianPhone, ...map.get(s.id)!,
    }))
    .sort((a, b) => b.balance - a.balance);
}

/** Server-side total of a fee structure's lines */
export function structureLines(raw: unknown) {
  const lines = (Array.isArray(raw) ? raw as { label?: unknown; amount?: unknown }[] : [])
    .filter((l) => l && String(l.label || '').trim())
    .map((l) => ({ label: String(l.label).trim(), amount: round(Number(l.amount) || 0) }));
  return { lines, total: round(lines.reduce((a, l) => a + l.amount, 0)) };
}
