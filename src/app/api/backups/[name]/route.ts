import { promises as fs } from 'node:fs';
import { authed, notFound } from '@/lib/http';
import { audit } from '@/lib/audit';
import { backupPath } from '@/lib/backup';

/** Download one backup file. Every download is logged: the file contains the whole database. */
export const GET = authed(['admin'], async (req, { params, user }) => {
  const file = backupPath(params.name);
  if (!file) throw notFound('Backup not found');
  const data = await fs.readFile(file).catch(() => null);
  if (!data) throw notFound('Backup not found');
  await audit({ user, req, action: 'download', entity: 'backup', entityId: params.name, summary: `Downloaded backup ${params.name}` });
  return new Response(new Uint8Array(data), {
    headers: {
      'Content-Type': 'application/gzip',
      'Content-Disposition': `attachment; filename="${params.name}"`,
      'Cache-Control': 'no-store',
    },
  });
});
