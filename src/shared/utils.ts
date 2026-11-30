import { fmtBS } from './bs';

/** Add a Cloudinary transformation so oversized images are never loaded */
export function cld(url: string | null | undefined, transform = 'f_auto,q_auto,w_800'): string {
  if (!url) return '';
  if (!url.includes('/upload/')) return url;
  return url.replace('/upload/', `/upload/${transform}/`);
}

/** Dates are shown in Bikram Sambat: "16 Asoj 2082" */
export function fmtDate(value: string | Date | null | undefined): string {
  return fmtBS(value) || fmtDateAD(value);
}

/** The same date in AD: "02 Oct 2025" */
export function fmtDateAD(value: string | Date | null | undefined): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

/** Both, for printed documents: "16 Asoj 2082 (02 Oct 2025)" */
export function fmtDateBoth(value: string | Date | null | undefined): string {
  const bs = fmtBS(value);
  const ad = fmtDateAD(value);
  return bs && ad ? `${bs} (${ad})` : ad;
}

/** yyyy-mm-dd for <input type="date"> */
export function isoDay(value: string | Date | null | undefined = new Date()): string {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

export const money = (value: unknown): string => (Number(value) || 0).toLocaleString('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export const pct = (part: number, whole: number): string => (whole ? `${((part / whole) * 100).toFixed(1)}%` : '—');

type Cell = string | number | boolean | null | undefined;

/** Build a CSV string — every cell is quoted so commas and Nepali text survive */
export function toCsv(columns: string[], rows: Cell[][]): string {
  const esc = (v: Cell) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  return [columns, ...rows].map((r) => r.map(esc).join(',')).join('\r\n');
}

/** Minimal CSV parser (quoted cells, commas and newlines inside quotes) */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  const src = text.replace(/^﻿/, '');
  for (let i = 0; i < src.length; i += 1) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"' && src[i + 1] === '"') { cell += '"'; i += 1; }
      else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && src[i + 1] === '\n') i += 1;
      row.push(cell); cell = '';
      if (row.some((c) => c.trim())) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell);
  if (row.some((c) => c.trim())) rows.push(row);
  return rows;
}
