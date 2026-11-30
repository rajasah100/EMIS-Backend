import type { Prisma } from '@/generated/prisma/client';
import { prisma } from '@/lib/prisma';
import { ApiError, authed, badRequest, body } from '@/lib/http';
import { pick } from '@/lib/fields';
import { studentSpec } from '@/lib/specs';
import { normaliseStudent } from '@/lib/students';
import { audit } from '@/lib/audit';

/**
 * POST /api/students/import  { rows: [{ studentId, name, gender, program, … }] }
 * Column names match the student fields. `program` may be a program code or title.
 * Existing student IDs are skipped, never overwritten.
 */
export const POST = authed(['admin', 'emis', 'department'], async (req, { user }) => {
  const { rows } = await body<{ rows?: Record<string, string>[] }>(req);
  if (!Array.isArray(rows) || !rows.length) throw badRequest('No rows to import');
  if (rows.length > 2000) throw badRequest('Import at most 2000 rows at a time');

  const programs = await prisma.program.findMany({ select: { id: true, code: true, title: true } });
  const findProgram = (v?: string) => {
    const key = (v || '').trim().toLowerCase();
    if (!key) return null;
    return programs.find((p) => p.code.toLowerCase() === key || p.title.toLowerCase() === key)?.id ?? undefined;
  };

  let created = 0;
  const skipped: { row: number; studentId: string; reason: string }[] = [];

  for (const [i, raw] of rows.entries()) {
    const rowNo = i + 2; // +1 for the header, +1 for 1-based numbering
    try {
      const row: Record<string, unknown> = { ...raw };
      if (row.gender) row.gender = String(row.gender).toLowerCase();
      if (row.disability) row.disability = /^(y|yes|true|1)$/i.test(String(row.disability));
      if (raw.program && !raw.programId) {
        const id = findProgram(raw.program);
        if (id === undefined) throw badRequest(`Unknown program "${raw.program}"`);
        row.programId = id;
      }
      const data = await normaliseStudent(user, pick(row, studentSpec), false);
      const exists = await prisma.student.findUnique({ where: { studentId: String(data.studentId) } });
      if (exists) {
        skipped.push({ row: rowNo, studentId: String(data.studentId), reason: 'Student ID already exists' });
        continue;
      }
      await prisma.student.create({ data: data as Prisma.StudentUncheckedCreateInput });
      created += 1;
    } catch (err) {
      skipped.push({
        row: rowNo,
        studentId: raw.studentId || '',
        reason: err instanceof ApiError ? err.message : 'Invalid values',
      });
    }
  }
  if (created) {
    await audit({ user, req, action: 'import', entity: 'student', summary: `Imported ${created} student(s) from CSV${skipped.length ? `, ${skipped.length} row(s) skipped` : ''}` });
  }
  return { created, skipped };
});
