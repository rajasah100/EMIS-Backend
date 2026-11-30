/**
 * Database backups without pg_dump: every table is read as JSON by PostgreSQL itself
 * (`json_agg`) and written back with `json_populate_recordset`, so dates, decimals, enums
 * and JSON columns round-trip exactly and new tables are included automatically.
 *
 * File: gzip of { app, version, createdAt, migration, tables: { Table: rows[] } }
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { gunzipSync, gzipSync } from 'node:zlib';
import type { PrismaClient } from '@/generated/prisma/client';

export const BACKUP_DIR = path.resolve(process.env.BACKUP_DIR || path.join(process.cwd(), 'backups'));
const KEEP = Math.max(1, Number(process.env.BACKUP_KEEP) || 30);
const FORMAT = 1;
/** Only names this app creates — anything else is refused, so a request can never reach other files */
export const NAME = /^salhesh-backup-\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}(-[a-z]+)?\.json\.gz$/;

type Db = Pick<PrismaClient, '$queryRawUnsafe' | '$executeRawUnsafe' | '$transaction'>;

const q = (name: string) => `"${name.replace(/"/g, '""')}"`;

/** App tables, parents before children (so a restore never inserts a row before what it points to) */
async function tablesInOrder(db: Db): Promise<string[]> {
  const tables = (await db.$queryRawUnsafe<{ name: string }[]>(
    `select table_name as name from information_schema.tables
     where table_schema = 'public' and table_type = 'BASE TABLE' and table_name <> '_prisma_migrations'
     order by table_name`,
  )).map((t) => t.name);
  const links = await db.$queryRawUnsafe<{ child: string; parent: string }[]>(
    `select c.relname as child, p.relname as parent
     from pg_constraint k
     join pg_class c on c.oid = k.conrelid
     join pg_class p on p.oid = k.confrelid
     join pg_namespace n on n.oid = c.relnamespace
     where k.contype = 'f' and n.nspname = 'public' and k.conrelid <> k.confrelid`,
  );
  const ordered: string[] = [];
  const left = new Set(tables);
  while (left.size) {
    const ready = [...left].filter((t) => !links.some((l) => l.child === t && left.has(l.parent)));
    if (!ready.length) throw new Error(`Circular foreign keys between: ${[...left].join(', ')}`);
    for (const t of ready) { ordered.push(t); left.delete(t); }
  }
  return ordered;
}

async function latestMigration(db: Db) {
  const rows = await db.$queryRawUnsafe<{ name: string }[]>(
    'select migration_name as name from "_prisma_migrations" where finished_at is not null order by finished_at desc limit 1',
  ).catch(() => []);
  return rows[0]?.name ?? '';
}

export interface BackupInfo { name: string; size: number; createdAt: string }

/** Write a new backup file and delete the oldest beyond BACKUP_KEEP */
export async function createBackup(db: Db, reason: 'auto' | 'manual' | 'cli' | 'pre-restore' = 'manual') {
  const tables: Record<string, unknown[]> = {};
  let rows = 0;
  for (const t of await tablesInOrder(db)) {
    const [{ data }] = await db.$queryRawUnsafe<{ data: unknown[] | null }[]>(`select json_agg(t) as data from ${q(t)} t`);
    tables[t] = data ?? [];
    rows += tables[t].length;
  }
  const createdAt = new Date();
  const payload = { app: 'salhesh-emis', version: FORMAT, createdAt: createdAt.toISOString(), migration: await latestMigration(db), tables };
  const stamp = createdAt.toISOString().slice(0, 19).replace(/:/g, '-');
  const name = `salhesh-backup-${stamp}-${reason}.json.gz`;

  await fs.mkdir(BACKUP_DIR, { recursive: true });
  const file = path.join(BACKUP_DIR, name);
  // write to a temp name first, so a crash never leaves a half-written backup that looks complete
  await fs.writeFile(`${file}.part`, gzipSync(JSON.stringify(payload), { level: 9 }));
  await fs.rename(`${file}.part`, file);
  await prune();
  const { size } = await fs.stat(file);
  return { name, size, tables: Object.keys(tables).length, rows };
}

export async function listBackups(): Promise<BackupInfo[]> {
  const names = await fs.readdir(BACKUP_DIR).catch(() => [] as string[]);
  const list = await Promise.all(names.filter((n) => NAME.test(n)).map(async (name) => {
    const s = await fs.stat(path.join(BACKUP_DIR, name));
    return { name, size: s.size, createdAt: s.mtime.toISOString() };
  }));
  return list.sort((a, b) => b.name.localeCompare(a.name));
}

async function prune() {
  const old = (await listBackups()).slice(KEEP);
  await Promise.all(old.map((b) => fs.unlink(path.join(BACKUP_DIR, b.name)).catch(() => undefined)));
}

/** Absolute path of a backup, or null if the name is not one of ours */
export function backupPath(name: string) {
  return NAME.test(name) ? path.join(BACKUP_DIR, name) : null;
}

/** Newest backup's age in hours (Infinity when there is none) */
export async function hoursSinceLastBackup() {
  const [latest] = await listBackups();
  return latest ? (Date.now() - new Date(latest.createdAt).getTime()) / 3600000 : Infinity;
}

/**
 * Replace every app table with the contents of a backup, in one transaction:
 * either everything is restored or nothing changes.
 */
export async function restoreBackup(db: Db, file: string) {
  const payload = JSON.parse(gunzipSync(await fs.readFile(file)).toString('utf8')) as {
    app?: string; version?: number; migration?: string; tables?: Record<string, unknown[]>;
  };
  if (payload.app !== 'salhesh-emis' || payload.version !== FORMAT || !payload.tables) {
    throw new Error('This is not a Salhesh EMIS backup file');
  }
  const order = await tablesInOrder(db);
  const missing = Object.keys(payload.tables).filter((t) => !order.includes(t));
  if (missing.length) throw new Error(`The database has no table(s) ${missing.join(', ')} — run the migrations first`);

  let rows = 0;
  await db.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(`truncate ${order.map(q).join(', ')} restart identity cascade`);
    for (const t of order) {
      const data = payload.tables![t];
      if (!data?.length) continue;
      // in chunks, so very large tables do not hit parameter-size limits
      for (let i = 0; i < data.length; i += 2000) {
        const chunk = data.slice(i, i + 2000);
        await tx.$executeRawUnsafe(
          `insert into ${q(t)} select * from json_populate_recordset(null::${q(t)}, $1::json)`,
          JSON.stringify(chunk),
        );
        rows += chunk.length;
      }
    }
  }, { timeout: 10 * 60 * 1000, maxWait: 30 * 1000 });
  return { tables: order.length, rows, migration: payload.migration ?? '' };
}
