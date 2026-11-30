import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { authed, body, intParam, open, query } from '@/lib/http';
import { makeSlug, pick } from '@/lib/fields';
import { staffPublicSpec, staffSpec } from '@/lib/specs';
import { canSeeHr, publicStaffSelect, staffScope } from '@/lib/staff';
import { audit } from '@/lib/audit';

/**
 * GET /api/staff
 *  public / editor      → website fields only (public: published + active staff)
 *  admin, emis, dept    → full HR records with ?all=1
 * Filters: departmentId, type, employment, status, gender, q
 */
export const GET = open(async (req, { user }) => {
  const q = query(req);
  const full = q.get('all') === '1' && canSeeHr(user);
  const staffView = q.get('all') === '1' && !!user;

  const where: Prisma.StaffWhereInput = full && user ? staffScope(user) : {};
  if (!staffView) Object.assign(where, { published: true, status: { in: ['active', 'on_leave'] } });
  for (const f of ['departmentId', 'type', 'employment', 'status', 'gender'] as const) {
    const v = q.get(f);
    if (v) (where as Record<string, unknown>)[f] = v;
  }
  const search = q.get('q')?.trim();
  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { post: { contains: search, mode: 'insensitive' } },
      { staffCode: { contains: search, mode: 'insensitive' } },
      { phone: { contains: search } },
    ];
  }

  const limit = intParam(q.get('limit'), 500, 1000);
  const orderBy: Prisma.StaffOrderByWithRelationInput[] = [{ order: 'asc' }, { name: 'asc' }];
  const [items, total] = await Promise.all([
    full
      ? prisma.staff.findMany({
        where, orderBy, take: limit,
        include: { department: { select: { id: true, title: true } }, user: { select: { id: true, email: true } } },
      })
      : prisma.staff.findMany({ where, orderBy, take: limit, select: publicStaffSelect }),
    prisma.staff.count({ where }),
  ]);
  return { items, total };
});

export const POST = authed(['admin', 'emis', 'editor'], async (req, { user }) => {
  const data = pick(await body(req), user.role === 'editor' ? staffPublicSpec : staffSpec);
  const staff = await prisma.staff.create({
    data: { ...data, slug: makeSlug(String(data.name)) } as Prisma.StaffUncheckedCreateInput,
  });
  await audit({ user, req, action: 'create', entity: 'staff', entityId: staff.id, summary: `Added staff ${staff.name} (${staff.post || staff.type})` });
  return staff;
});
