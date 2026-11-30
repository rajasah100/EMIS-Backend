import { prisma } from '@/lib/prisma';
import { authed, body, open } from '@/lib/http';
import { pick } from '@/lib/fields';
import { settingSpec } from '@/lib/specs';
import { getSettings } from '@/lib/settings';
import { audit, diff } from '@/lib/audit';

export const GET = open(async () => getSettings());

export const PUT = authed(['admin', 'editor'], async (req, { user }) => {
  const before = await getSettings();
  const data = pick(await body(req), settingSpec, true);
  const saved = await prisma.setting.update({ where: { id: 'site' }, data });
  const changes = diff(before, data);
  if (changes.length) {
    await audit({ user, req, action: 'update', entity: 'settings', entityId: 'site', summary: `Website settings: ${changes.map((c) => c.field).join(', ')}`, changes });
  }
  return saved;
});
