import { authed, query } from '@/lib/http';
import { studentWhere } from '@/lib/students';
import { dueRows } from '@/lib/dues';

/** GET ?programId=&term=&section=&status=&q=&min= → students who owe money (status defaults to active) */
export const GET = authed(['admin', 'department', 'emis'], async (req, { user }) => {
  const q = new URLSearchParams(query(req));
  if (!q.get('status')) q.set('status', 'active');
  if (q.get('status') === 'all') q.delete('status');
  const rows = await dueRows(studentWhere(user, q), Math.max(Number(q.get('min')) || 0, 0.01));
  return {
    items: rows,
    total: rows.length,
    totalDue: Math.round(rows.reduce((a, r) => a + r.balance, 0) * 100) / 100,
  };
});
