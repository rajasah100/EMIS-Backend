import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { authed, dayRange, intParam, query } from '@/lib/http';

/**
 * GET ?entity=&action=&userId=&q=&from=&to=&entityId=&page=&limit=
 * Admin only. The log is read-only: there is no route that edits or deletes entries.
 */
export const GET = authed(['admin'], async (req) => {
  const q = query(req);
  const where: Prisma.AuditLogWhereInput = {};
  if (q.get('entity')) where.entity = q.get('entity')!;
  if (q.get('entityId')) where.entityId = q.get('entityId')!;
  if (q.get('action')) where.action = q.get('action')!;
  if (q.get('userId')) where.userId = q.get('userId')!;
  const range = dayRange(q.get('from'), q.get('to'));
  if (range) where.createdAt = range;
  const text = q.get('q')?.trim();
  if (text) {
    where.OR = [
      { summary: { contains: text, mode: 'insensitive' } },
      { userName: { contains: text, mode: 'insensitive' } },
    ];
  }

  const limit = intParam(q.get('limit'), 50, 500);
  const page = intParam(q.get('page'), 1);
  const [items, total, entities, users] = await Promise.all([
    prisma.auditLog.findMany({ where, orderBy: { createdAt: 'desc' }, take: limit, skip: (page - 1) * limit }),
    prisma.auditLog.count({ where }),
    // filter options
    prisma.auditLog.groupBy({ by: ['entity'], _count: true, orderBy: { entity: 'asc' } }),
    prisma.auditLog.groupBy({ by: ['userId', 'userName'], where: { userId: { not: null } }, _count: true, orderBy: { userName: 'asc' } }),
  ]);
  return {
    items, total, page, limit,
    entities: entities.map((e) => e.entity),
    users: users.map((u) => ({ id: u.userId, name: u.userName })),
  };
});
