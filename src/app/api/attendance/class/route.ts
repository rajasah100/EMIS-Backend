import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { authed, badRequest, body, query } from '@/lib/http';
import { assertClass } from '@/lib/scope';
import { classKey, sessionKey, status } from '@/lib/attendance';
import { audit } from '@/lib/audit';

const ROLES = ['admin', 'emis', 'department', 'teacher'] as const;

/** Active students of the class, plus anyone already marked in this session */
async function roster(k: ReturnType<typeof classKey>, sessionId?: string) {
  const where: Prisma.StudentWhereInput = {
    programId: k.programId,
    term: k.term,
    status: 'active',
    ...(k.section ? { section: k.section } : {}),
  };
  return prisma.student.findMany({
    where: sessionId ? { OR: [where, { attendance: { some: { sessionId } } }] } : where,
    select: { id: true, name: true, rollNo: true, studentId: true },
    orderBy: [{ rollNo: 'asc' }, { name: 'asc' }],
  });
}

/** GET ?date=&programId=&term=&section=&subjectId= → the register for that class and day */
export const GET = authed([...ROLES], async (req, { user }) => {
  const k = classKey(query(req));
  await assertClass(user, k);
  const session = await prisma.attendanceSession.findUnique({
    where: { key: sessionKey(k) },
    include: { records: true },
  });
  const students = await roster(k, session?.id);
  const marked = new Map(session?.records.map((r) => [r.studentId, r]) ?? []);
  const rows = students.map((s) => ({
    studentId: s.id,
    name: s.name,
    rollNo: s.rollNo,
    code: s.studentId,
    status: marked.get(s.id)?.status ?? null,
    remarks: marked.get(s.id)?.remarks ?? '',
  }));
  return {
    session: session ? { id: session.id, takenBy: session.takenBy, updatedAt: session.updatedAt } : null,
    rows,
  };
});

/** POST { date, programId, term, section, subjectId, records: [{ studentId, status, remarks }] } */
export const POST = authed([...ROLES], async (req, { user }) => {
  const b = await body<Record<string, unknown> & { records?: { studentId: string; status: string; remarks?: string }[] }>(req);
  const k = classKey(b);
  await assertClass(user, k);
  if (!Array.isArray(b.records) || !b.records.length) throw badRequest('Mark at least one student');

  const key = sessionKey(k);
  const existing = await prisma.attendanceSession.findUnique({ where: { key } });
  const allowed = new Set((await roster(k, existing?.id)).map((s) => s.id));
  const records = b.records
    .filter((r) => r && r.status)
    .map((r) => {
      if (!allowed.has(r.studentId)) throw badRequest('A student in the list does not belong to this class');
      return { studentId: r.studentId, status: status(r.status), remarks: String(r.remarks || '').slice(0, 200) };
    });

  const session = await prisma.$transaction(async (tx) => {
    const s = await tx.attendanceSession.upsert({
      where: { key },
      update: { takenBy: user.name },
      create: {
        key, date: k.date, programId: k.programId, term: k.term, section: k.section,
        subjectId: k.subjectId, takenBy: user.name,
      },
    });
    for (const r of records) {
      await tx.attendanceRecord.upsert({
        where: { sessionId_studentId: { sessionId: s.id, studentId: r.studentId } },
        update: { status: r.status, remarks: r.remarks },
        create: { sessionId: s.id, ...r },
      });
    }
    return s;
  });
  const tally = records.reduce<Record<string, number>>((a, r) => ({ ...a, [r.status]: (a[r.status] || 0) + 1 }), {});
  const subject = k.subjectId ? await prisma.subject.findUnique({ where: { id: k.subjectId }, select: { title: true } }) : null;
  await audit({
    user, req, action: existing ? 'update' : 'create', entity: 'attendance', entityId: session.id,
    summary: `${existing ? 'Corrected' : 'Took'} attendance for ${subject?.title || 'whole day'}, ${k.date.toISOString().slice(0, 10)}: ${Object.entries(tally).map(([s, n]) => `${n} ${s}`).join(', ')}`,
  });
  return { ok: true, sessionId: session.id, saved: records.length };
});
