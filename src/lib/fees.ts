import { prisma } from './prisma';

const ONES = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];

function underThousand(n: number): string {
  if (n === 0) return '';
  if (n < 20) return ONES[n];
  if (n < 100) return `${TENS[Math.floor(n / 10)]}${n % 10 ? ` ${ONES[n % 10]}` : ''}`;
  return `${ONES[Math.floor(n / 100)]} Hundred${n % 100 ? ` ${underThousand(n % 100)}` : ''}`;
}

/** Nepali/Indian numbering: 19200 → "Nineteen Thousand Two Hundred" */
function inWords(n: number): string {
  if (n === 0) return 'Zero';
  const parts: string[] = [];
  let rest = n;
  for (const [size, name] of [[10000000, 'Crore'], [100000, 'Lakh'], [1000, 'Thousand']] as const) {
    const count = Math.floor(rest / size);
    if (count) {
      parts.push(`${inWords(count)} ${name}`);
      rest %= size;
    }
  }
  if (rest) parts.push(underThousand(rest));
  return parts.join(' ').trim();
}

/** 19200 → "Rupees Nineteen Thousand Two Hundred Only." */
export function amountInWords(amount: number) {
  const value = Math.abs(Number(amount) || 0);
  const rupees = Math.floor(value);
  const paisa = Math.round((value - rupees) * 100);
  let text = `Rupees ${inWords(rupees)}`;
  if (paisa) text += ` and ${inWords(paisa)} Paisa`;
  return `${text} Only.`;
}

/** Sequence label for a date — keyed on the AD year the receipt is issued in: "2026/27" */
export function seriesFor(date = new Date()) {
  const y = date.getFullYear();
  return `${y}/${String((y + 1) % 100).padStart(2, '0')}`;
}

/** Atomic, gap-free bill numbers: "2026/27-00042" (INSERT … ON CONFLICT is a single statement) */
export async function nextBillNo(date = new Date()) {
  const series = seriesFor(date);
  const rows = await prisma.$queryRaw<{ value: number }[]>`
    INSERT INTO "Counter" ("key", "value") VALUES (${`receipt:${series}`}, 1)
    ON CONFLICT ("key") DO UPDATE SET "value" = "Counter"."value" + 1
    RETURNING "value"`;
  return `${series}-${String(rows[0].value).padStart(5, '0')}`;
}

const num = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : 0;
};

/** Totals are always recomputed on the server — never trusted from the browser */
export function computeTotals(body: Record<string, unknown>) {
  const rawLines = Array.isArray(body.lines) ? body.lines as { label?: unknown; amount?: unknown }[] : [];
  const lines = rawLines
    .filter((l) => l && (l.label || l.amount))
    .map((l) => ({ label: String(l.label || '').trim(), amount: num(l.amount) }));

  const subTotal = lines.reduce((sum, l) => sum + l.amount, 0);
  const scholarship = num(body.scholarship);
  const previousBalance = num(body.previousBalance);
  const rebate = num(body.rebate);
  const paid = num(body.paid);
  const total = subTotal - scholarship - rebate + previousBalance;
  const balance = paid - total;

  return {
    lines, subTotal, scholarship, previousBalance, rebate, total, paid,
    advance: balance > 0 ? balance : 0,
    dueAmount: balance < 0 ? -balance : 0,
    amountInWords: amountInWords(paid),
  };
}
