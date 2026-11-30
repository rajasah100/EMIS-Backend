import { authed, body, forbidden, notFound, open } from '@/lib/http';
import { pick } from '@/lib/fields';
import { resources } from '@/lib/content';
import { destroyAll } from '@/lib/cloudinary';
import { audit, diff } from '@/lib/audit';

function resourceOf(name: string) {
  const r = resources[name];
  if (!r) throw notFound(`Unknown resource: ${name}`);
  return r;
}

/** GET /api/content/:resource/:key — key is the id or the slug */
export const GET = open(async (_req, { params, user }) => {
  const r = resourceOf(params.resource);
  const where: Record<string, unknown> = r.slug
    ? { OR: [{ id: params.key }, { slug: params.key }] }
    : { id: params.key };
  if (!user) where.published = true;
  const item = await r.delegate().findFirst({ where, include: r.include });
  if (!item) throw notFound();
  return item;
});

export const PUT = authed('any', async (req, { params, user }) => {
  const r = resourceOf(params.resource);
  if (!r.write.includes(user.role)) throw forbidden();
  const data = pick(await body(req), r.spec, true);
  const before = await r.delegate().findFirst({ where: { id: params.key } });
  const item = await r.delegate().update({ where: { id: params.key }, data, include: r.include }) as { id: string; title?: string };
  const changes = diff(before, data);
  if (changes.length) {
    await audit({ user, req, action: 'update', entity: params.resource, entityId: item.id, summary: `Edited ${params.resource.replace(/s$/, '')}: ${item.title || item.id}`, changes });
  }
  return item;
});

/** Deleting also removes the record's Cloudinary files */
export const DELETE = authed('any', async (req, { params, user }) => {
  const r = resourceOf(params.resource);
  if (!r.write.includes(user.role)) throw forbidden();
  const d = r.delegate();
  const item = await d.findFirst({ where: { id: params.key } });
  if (!item) throw notFound();
  if (r.beforeDelete) await r.beforeDelete(params.key);
  await d.delete({ where: { id: params.key } });
  await audit({ user, req, action: 'delete', entity: params.resource, entityId: params.key, summary: `Deleted ${params.resource.replace(/s$/, '')}: ${(item as { title?: string }).title || params.key}` });
  await destroyAll(item);
  return { ok: true };
});
