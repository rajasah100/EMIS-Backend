/**
 * Bikram Sambat (BS) dates. The database keeps every date in AD; BS is only for showing and typing dates.
 * Supported range: 2000-01-01 to 2090-12-30 BS (1943–2034 AD); outside it the helpers return ''.
 */
import NepaliDate from 'nepali-date-converter';

export const BS_MONTHS = [
  'Baisakh', 'Jestha', 'Asar', 'Shrawan', 'Bhadra', 'Asoj', 'Kartik', 'Mangsir', 'Poush', 'Magh', 'Falgun', 'Chaitra',
] as const;
export const BS_MIN_YEAR = 2000;
export const BS_MAX_YEAR = 2090;

export interface BsDate { year: number; month: number; day: number } // month is 1–12

/**
 * Date-only values (yyyy-mm-dd, or midnight UTC as the API sends them) are read as that calendar day,
 * so a birthday never shifts by one day because of the time zone.
 */
function toLocal(value: string | Date): Date | null {
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    const midnightUtc = !value.getUTCHours() && !value.getUTCMinutes() && !value.getUTCSeconds() && !value.getUTCMilliseconds();
    return midnightUtc ? new Date(value.getUTCFullYear(), value.getUTCMonth(), value.getUTCDate()) : value;
  }
  const m = /^(\d{4})-(\d{2})-(\d{2})(T00:00:00(\.000)?Z)?$/.exec(value);
  if (m) return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function toBS(value: string | Date | null | undefined): BsDate | null {
  if (!value) return null;
  const d = toLocal(value);
  if (!d) return null;
  try {
    const { year, month, date } = NepaliDate.fromAD(d).getBS();
    return { year, month: month + 1, day: date };
  } catch {
    return null; // outside the supported range
  }
}

const pad = (n: number) => String(n).padStart(2, '0');

/** "2082-06-16" */
export function bsString(value: string | Date | null | undefined): string {
  const b = toBS(value);
  return b ? `${b.year}-${pad(b.month)}-${pad(b.day)}` : '';
}

/** "16 Asoj 2082" */
export function fmtBS(value: string | Date | null | undefined): string {
  const b = toBS(value);
  return b ? `${b.day} ${BS_MONTHS[b.month - 1]} ${b.year}` : '';
}

/** BS (year, month 1–12, day) → AD "yyyy-mm-dd", or '' when the date does not exist */
export function bsToAD(year: number, month: number, day: number): string {
  try {
    const d = new NepaliDate(year, month - 1, day);
    const back = d.getBS();
    if (back.year !== year || back.month !== month - 1 || back.date !== day) return '';
    const ad = d.toJsDate();
    return `${ad.getFullYear()}-${pad(ad.getMonth() + 1)}-${pad(ad.getDate())}`;
  } catch {
    return '';
  }
}

/** "2082-06-16" (BS) → AD "yyyy-mm-dd"; accepts / or - and single-digit parts */
export function parseBS(text: string): string {
  const m = /^\s*(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})\s*$/.exec(text || '');
  return m ? bsToAD(Number(m[1]), Number(m[2]), Number(m[3])) : '';
}

/** Days in a BS month (29–32) */
export function bsMonthDays(year: number, month: number): number {
  try {
    const start = new NepaliDate(year, month - 1, 1).toJsDate();
    const next = month === 12 ? new NepaliDate(year + 1, 0, 1) : new NepaliDate(year, month, 1);
    return Math.round((next.toJsDate().getTime() - start.getTime()) / 86400000);
  } catch {
    return 30;
  }
}

/** Today in BS */
export const todayBS = () => toBS(new Date());
