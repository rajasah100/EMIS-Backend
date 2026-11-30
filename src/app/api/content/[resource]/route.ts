import { authed, body, forbidden, intParam, notFound, open, query } from '@/lib/http';
import { makeSlug, pick } from '@/lib/fields';
import { resources } from '@/lib/content';
import { audit } from '@/lib/audit';

function resourceOf(name: string) {
  const r = resources[name];
  if (!r) throw notFound(`Unknown resource: ${name}`);
  return r;
}

/**
 * GET /api/content/:resource
 * Public (published only). ?all=1 includes hidden items for logged-in staff.
 * ?q= search · ?limit= ?page= · filters listed per resource (e.g. ?category=Result)
 */
export const GET = open(async (req, { params, user }) => {
  const r = resourceOf(params.resource);
  const q = query(req);
  const where: Record<string, unknown> = {};

  const adminView = q.get('all') === '1';
  if (adminView && !user) throw forbidden('Log in to see hidden items');
  if (!adminView) where.published = true;

  for (const f of r.filters) {
    const v = q.get(f);
    if (v) where[f] = v;
  }
  const search = q.get('q')?.trim();
  if (search && r.search.length) {
    where.OR = r.search.map((f) => ({ [f]: { contains: search, mode: 'insensitive' } }));
  }
  if (r.publicWhere) Object.assign(where, r.publicWhere(q));

  const limit = intParam(q.get('limit'), 0, 500);
  const page = intParam(q.get('page'), 1);
  const d = r.delegate();
  const [items, total] = await Promise.all([
    d.findMany({
      where,
      orderBy: r.orderBy,
      include: r.include,
      ...(limit ? { take: limit, skip: (page - 1) * limit } : {}),
    }),
    d.count({ where }),
  ]);
  return { items, total, page, limit };
});

export const POST = authed('any', async (req, { params, user }) => {
  const r = resourceOf(params.resource);
  if (!r.write.includes(user.role)) throw forbidden();
  const data = pick(await body(req), r.spec);
  if (r.slug) data.slug = makeSlug(String(data.title || ''));
  const item = await r.delegate().create({ data, include: r.include }) as { id: string; title?: string };
  await audit({ user, req, action: 'create', entity: params.resource, entityId: item.id, summary: `Added ${params.resource.replace(/s$/, '')}: ${item.title || item.id}` });
  return item;
});
