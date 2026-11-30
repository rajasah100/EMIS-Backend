import { authed } from '@/lib/http';
import { loadExam } from '@/lib/exams';
import { examResults } from '@/lib/results';

/** Computed ledger: per-subject pass/fail, totals, percentage, division and rank */
export const GET = authed(['admin', 'emis', 'department', 'teacher'], async (_req, { params, user }) => {
  await loadExam(user, params.id);
  return examResults(params.id);
});
