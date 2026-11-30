import { prisma } from '@/lib/prisma';
import { authed } from '@/lib/http';
import { audit } from '@/lib/audit';
import { BACKUP_DIR, createBackup, listBackups } from '@/lib/backup';

/** Admin only — a backup holds every student's personal data and all fee records */
export const GET = authed(['admin'], async () => ({
  items: await listBackups(),
  folder: BACKUP_DIR,
  keep: Number(process.env.BACKUP_KEEP) || 30,
  auto: process.env.BACKUP_AUTO !== 'off',
}));

/** Make a backup right now */
export const POST = authed(['admin'], async (req, { user }) => {
  const result = await createBackup(prisma, 'manual');
  await audit({
    user, req, action: 'create', entity: 'backup', entityId: result.name,
    summary: `Backup made: ${result.rows} rows from ${result.tables} tables (${Math.round(result.size / 1024)} KB)`,
  });
  return result;
});
