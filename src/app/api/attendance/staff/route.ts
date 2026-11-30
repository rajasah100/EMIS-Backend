import { prisma } from '@/lib/prisma';
import { authed, badRequest, body, query } from '@/lib/http';
import { status } from '@/lib/attendance';
import { staffScope } from '@/lib/staff';

const ROLES = ['admin', 'emis', 'department'] as const;

function day(v: string | null | undefined) {
  if (!v || !/^\d{4}-\d{2}-\d{2}$/.test(v)) throw badRequest('Choose a date');
  return new Date(`${v}T00:00:00Z`);
}

/** GET ?date= → every active staff member with that day's status */
export const GET = authed([...ROLES], async (req, { user }) => {
  const date = day(query(req).get('date'));
  const staff = await prisma.staff.findMany({
    where: { ...staffScope(user), status: { in: ['active', 'on_leave'] } },
    select: {
      id: true, name: true, post: true,
      attendance: { where: { date } },
    },
    orderBy: [{ order: 'asc' }, { name: 'asc' }],
  });
  return {
    rows: staff.map((s) => ({
      staffId: s.id,
      name: s.name,
      post: s.post,
      status: s.attendance[0]?.status ?? null,
      checkIn: s.attendance[0]?.checkIn ?? '',
      checkOut: s.attendance[0]?.checkOut ?? '',
      remarks: s.attendance[0]?.remarks ?? '',
    })),
  };
});

/** POST { date, records: [{ staffId, status, checkIn, checkOut, remarks }] } */
export const POST = authed([...ROLES], async (req, { user }) => {
  const b = await body<{ date?: string; records?: Record<string, string>[] }>(req);
  const date = day(b.date);
  if (!Array.isArray(b.records)) throw badRequest('Nothing to save');

  const allowed = new Set((await prisma.staff.findMany({ where: staffScope(user), select: { id: true } })).map((s) => s.id));
  const records = b.records.filter((r) => r && r.status).map((r) => {
    if (!allowed.has(r.staffId)) throw badRequest('A staff member in the list is outside your department');
    return {
      staffId: r.staffId,
      status: status(r.status),
      checkIn: String(r.checkIn || '').slice(0, 10),
      checkOut: String(r.checkOut || '').slice(0, 10),
      remarks: String(r.remarks || '').slice(0, 200),
    };
  });

  await prisma.$transaction(records.map((r) => prisma.staffAttendance.upsert({
    where: { staffId_date: { staffId: r.staffId, date } },
    update: r,
    create: { ...r, date },
  })));
  return { ok: true, saved: records.length };
});
