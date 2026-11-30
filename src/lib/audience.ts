import { AUDIENCES, type Audience } from '@/shared/constants';
import type { SessionUser } from '@/shared/types';
import { money } from '@/shared/utils';
import { prisma } from './prisma';
import { badRequest } from './http';
import { studentWhere } from './students';
import { staffScope } from './staff';
import { dueRows } from './dues';
import { isEmail, normalisePhone } from './notify';

export interface Recipient { name: string; to: string; vars: Record<string, string> }

export interface AudienceInput {
  audience?: string; programId?: string; term?: string | number; section?: string; status?: string;
  date?: string; minDue?: string | number; custom?: string;
}

export const MAX_RECIPIENTS = 1000;

/** Fill {name}, {due}, … — unknown placeholders are left as typed */
export const fillTemplate = (text: string, vars: Record<string, string>) => (
  text.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? vars[k] : m))
);

/** Who a message goes to, with one address each (phone for SMS, email for email) */
export async function resolveRecipients(u: SessionUser, input: AudienceInput, channel: 'sms' | 'email') {
  const audience = String(input.audience || '') as Audience;
  if (!(audience in AUDIENCES)) throw badRequest('Choose who the message goes to');

  const q = new URLSearchParams();
  if (input.programId) q.set('programId', String(input.programId));
  if (input.term) q.set('term', String(input.term));
  if (input.section) q.set('section', String(input.section));
  const status = String(input.status || 'active');
  if (status !== 'all') q.set('status', status);
  const students = studentWhere(u, q);

  const contact = (...candidates: (string | null | undefined)[]) => {
    for (const c of candidates) {
      if (!c) continue;
      if (channel === 'sms') { const p = normalisePhone(c); if (p) return p; }
      else if (isEmail(c)) return c.trim();
    }
    return null;
  };

  const raw: { name: string; to: string | null; vars: Record<string, string> }[] = [];
  const parts: string[] = [AUDIENCES[audience]];

  switch (audience) {
    case 'students':
    case 'guardians': {
      if (audience === 'guardians' && channel === 'email') throw badRequest('Guardians have no email on record — use SMS');
      const list = await prisma.student.findMany({
        where: students,
        select: { name: true, studentId: true, phone: true, email: true, guardianPhone: true },
      });
      for (const s of list) {
        const to = audience === 'guardians' ? contact(s.guardianPhone) : contact(channel === 'sms' ? s.phone : s.email);
        raw.push({ name: s.name, to, vars: { name: s.name, studentId: s.studentId } });
      }
      break;
    }
    case 'dues': {
      const rows = await dueRows(students, Math.max(Number(input.minDue) || 0, 0.01));
      const emails = channel === 'email'
        ? new Map((await prisma.student.findMany({
          where: { id: { in: rows.map((r) => r.studentId) } }, select: { id: true, email: true },
        })).map((s) => [s.id, s.email]))
        : new Map<string, string>();
      for (const r of rows) {
        const to = channel === 'sms' ? contact(r.phone, r.guardianPhone) : contact(emails.get(r.studentId));
        raw.push({ name: r.name, to, vars: { name: r.name, studentId: r.code, due: money(r.balance) } });
      }
      if (input.minDue) parts.push(`at least Rs ${input.minDue}`);
      break;
    }
    case 'absent': {
      const date = String(input.date || '');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw badRequest('Choose the date of absence');
      const records = await prisma.attendanceRecord.findMany({
        where: { status: 'absent', session: { date: new Date(`${date}T00:00:00Z`) }, student: students },
        distinct: ['studentId'],
        select: { student: { select: { name: true, studentId: true, phone: true, email: true, guardianPhone: true } } },
      });
      for (const { student: s } of records) {
        const to = channel === 'sms' ? contact(s.guardianPhone, s.phone) : contact(s.email);
        raw.push({ name: s.name, to, vars: { name: s.name, studentId: s.studentId, date } });
      }
      parts.push(date);
      break;
    }
    case 'staff': {
      const list = await prisma.staff.findMany({
        where: { ...staffScope(u), status: { in: ['active', 'on_leave'] } },
        select: { name: true, phone: true, email: true },
      });
      for (const s of list) raw.push({ name: s.name, to: contact(channel === 'sms' ? s.phone : s.email), vars: { name: s.name } });
      break;
    }
    case 'custom': {
      for (const item of String(input.custom || '').split(/[\s,;]+/).filter(Boolean)) {
        raw.push({ name: item, to: contact(item), vars: { name: '' } });
      }
      break;
    }
    default:
      break;
  }

  if (audience !== 'staff' && audience !== 'custom') {
    if (input.programId) {
      const p = await prisma.program.findUnique({ where: { id: String(input.programId) }, select: { title: true } });
      if (p) parts.push(p.title);
    }
    if (input.term) parts.push(`Sem/Yr ${input.term}`);
    if (input.section) parts.push(`Section ${input.section}`);
  }

  // One message per address + name (two siblings can share a guardian phone and still get their own text)
  const seen = new Set<string>();
  const recipients: Recipient[] = [];
  let skipped = 0;
  for (const r of raw) {
    if (!r.to) { skipped += 1; continue; }
    const key = `${r.to}|${r.name}`;
    if (seen.has(key)) continue;
    seen.add(key);
    recipients.push({ name: r.name, to: r.to, vars: r.vars });
  }
  return { recipients, skipped, label: parts.join(' · ') };
}
