/**
 * npm run backup                                  → make a backup now (backups/ or BACKUP_DIR)
 * npm run backup:restore -- <file> --yes          → replace the whole database with a backup
 *
 * A restore first makes a "pre-restore" backup of the current data, so it can be undone.
 * Run the migrations (npm run migrate:deploy) before restoring into an empty database.
 */
import 'dotenv/config';
import path from 'node:path';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client';
import { BACKUP_DIR, createBackup, restoreBackup } from '../src/lib/backup';

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
const [command, fileArg] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const kb = (n: number) => `${Math.round(n / 1024)} KB`;

async function main() {
  if (command === 'create') {
    const b = await createBackup(prisma, 'cli');
    console.log(`Backup written: ${path.join(BACKUP_DIR, b.name)} (${b.rows} rows, ${b.tables} tables, ${kb(b.size)})`);
    return;
  }

  if (command === 'restore') {
    if (!fileArg) throw new Error('Give the backup file: npm run backup:restore -- backups/<file>.json.gz --yes');
    const file = path.resolve(fileArg);
    if (!process.argv.includes('--yes')) {
      console.log(`This will REPLACE ALL DATA in ${process.env.DATABASE_URL?.replace(/:[^:@/]*@/, ':****@')}`);
      console.log(`with the contents of ${file}.`);
      console.log('Run the same command again with --yes to continue.');
      process.exitCode = 1;
      return;
    }
    const safety = await createBackup(prisma, 'pre-restore');
    console.log(`Current data saved first: ${safety.name}`);
    const r = await restoreBackup(prisma, file);
    console.log(`Restored ${r.rows} rows into ${r.tables} tables${r.migration ? ` (backup made at migration ${r.migration})` : ''}.`);
    return;
  }

  console.log('Usage:\n  npm run backup\n  npm run backup:restore -- <file> --yes');
  process.exitCode = 1;
}

main()
  .catch((err) => { console.error(err instanceof Error ? err.message : err); process.exitCode = 1; })
  .finally(() => prisma.$disconnect());
