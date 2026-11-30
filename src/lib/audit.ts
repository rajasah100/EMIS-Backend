import type { NextRequest } from 'next/server';
import type { SessionUser } from '@/shared/types';
import { prisma } from './prisma';
import { clientIp } from './http';

export type Change = { field: string; from: unknown; to: unknown };

/** Never written to the log as values */
const SECRET = new Set(['password', 'passwordHash', 'token']);
/** Housekeeping columns that change on every save */
const SKIP = new Set(['updatedAt', 'createdAt', 'id']);

/** Comparable, readable form of a value: dates as yyyy-mm-dd, decimals as numbers, long text shortened */
function plain(v: unknown): unknown {
  if (v === undefined) return null;
  if (v instanceof Date) return v.toISOString().slice(0, 10);
  if (v && typeof v === 'object' && 'toNumber' in v && typeof (v as { toNumber: unknown }).toNumber === 'function') {
    return (v as { toNumber: () => number }).toNumber();
  }
  if (v && typeof v === 'object') {
    // uploaded files: only the file name matters in the log
    const o = v as Record<string, unknown>;
    if (typeof o.url === 'string') return o.originalName || o.url;
    return JSON.stringify(v);
  }
  if (typeof v === 'string' && v.length > 200) return `${v.slice(0, 200)}…`;
  return v;
}

/**
 * Field-by-field differences for the keys in `after` (the data being saved).
 * Works with Prisma rows and with the plain objects routes build for updates.
 */
export function diff(before: object | null | undefined, after: object, labels: Record<string, string> = {}): Change[] {
  const b = (before ?? {}) as Record<string, unknown>;
  const out: Change[] = [];
  for (const [key, raw] of Object.entries(after)) {
    if (SKIP.has(key) || raw === undefined) continue;
    const from = plain(b[key]);
    const to = plain(raw);
    if (JSON.stringify(from ?? '') === JSON.stringify(to ?? '')) continue;
    out.push(SECRET.has(key)
      ? { field: labels[key] || key, from: '••••', to: '•••• (changed)' }
      : { field: labels[key] || key, from, to });
  }
  return out;
}

export interface AuditEntry {
  /** null for anonymous events such as a failed login */
  user: Pick<SessionUser, 'id' | 'name' | 'role'> | null;
  req?: NextRequest;
  action: string;
  entity: string;
  entityId?: string;
  summary: string;
  changes?: Change[];
}

/**
 * Write one log entry. Logging must never break the action it records,
 * so failures are only reported on the server console.
 */
export async function audit(e: AuditEntry) {
  try {
    await prisma.auditLog.create({
      data: {
        userId: e.user?.id ?? null,
        userName: e.user?.name ?? '',
        role: e.user?.role ?? '',
        action: e.action,
        entity: e.entity,
        entityId: e.entityId ?? '',
        summary: e.summary.slice(0, 500),
        changes: (e.changes ?? []) as never,
        ip: e.req ? clientIp(e.req) : '',
      },
    });
  } catch (err) {
    console.error('Audit log write failed', err);
  }
}
