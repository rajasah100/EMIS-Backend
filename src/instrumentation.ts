/**
 * Runs once when the backend server starts. Starts the daily backup: every hour it checks
 * whether the newest backup is older than 24 hours, and makes one if so.
 * Set BACKUP_AUTO=off to disable (for example on serverless hosting, where nothing runs between
 * requests — use a cron job with `npm run backup` there instead).
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs' || process.env.BACKUP_AUTO === 'off') return;

  const g = globalThis as unknown as { backupTimer?: ReturnType<typeof setInterval> };
  if (g.backupTimer) return; // dev hot reloads call register() again

  const { prisma } = await import('./lib/prisma');
  const { createBackup, hoursSinceLastBackup } = await import('./lib/backup');

  const check = async () => {
    try {
      if ((await hoursSinceLastBackup()) < 24) return;
      const b = await createBackup(prisma, 'auto');
      console.log(`[backup] ${b.name} — ${b.rows} rows, ${Math.round(b.size / 1024)} KB`);
    } catch (err) {
      console.error('[backup] automatic backup failed', err);
    }
  };

  setTimeout(check, 60 * 1000); // shortly after start, not during it
  g.backupTimer = setInterval(check, 60 * 60 * 1000);
}
