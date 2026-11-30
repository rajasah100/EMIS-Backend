import { ATTENDANCE_STATUSES } from '@/shared/constants';
import { badRequest } from './http';

export type ClassKey = { date: Date; day: string; programId: string; term: number; section: string; subjectId: string | null };

/** Parses and validates the class identity shared by the roster GET and the save POST */
export function classKey(src: { get(k: string): string | null } | Record<string, unknown>): ClassKey {
  const get = (k: string) => {
    const v = typeof (src as { get?: unknown }).get === 'function'
      ? (src as { get(k: string): string | null }).get(k)
      : (src as Record<string, unknown>)[k];
    return v === undefined || v === null ? '' : String(v).trim();
  };
  const day = get('date');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) throw badRequest('Choose a date');
  const programId = get('programId');
  const term = Number(get('term'));
  if (!programId || !term) throw badRequest('Choose the program and semester/year');
  return {
    date: new Date(`${day}T00:00:00Z`),
    day,
    programId,
    term,
    section: get('section'),
    subjectId: get('subjectId') || null,
  };
}

/** Unique session key — the same class on the same day is always one session */
export const sessionKey = (k: ClassKey) => [k.day, k.programId, k.term, k.section, k.subjectId || ''].join('|');

export function status(v: unknown) {
  const s = String(v || '');
  if (!(ATTENDANCE_STATUSES as readonly string[]).includes(s)) throw badRequest(`Invalid attendance status "${s}"`);
  return s as (typeof ATTENDANCE_STATUSES)[number];
}

/** present + late count as attended */
export function summarise(counts: Partial<Record<string, number>>) {
  const present = counts.present || 0;
  const late = counts.late || 0;
  const absent = counts.absent || 0;
  const leave = counts.leave || 0;
  const total = present + late + absent + leave;
  return {
    present, late, absent, leave, total,
    percent: total ? Math.round(((present + late) / total) * 1000) / 10 : 0,
  };
}
