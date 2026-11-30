import { prisma } from '@/lib/prisma';
import { authed, badRequest, body } from '@/lib/http';
import { assertProgram } from '@/lib/scope';
import { audit } from '@/lib/audit';

/**
 * POST /api/students/promote  { programId, term, section?, studentIds? }
 * Moves active students to the next semester/year; those in the final term graduate.
 * Pass studentIds to promote only some students (e.g. excluding those held back).
 */
export const POST = authed(['admin', 'emis', 'department'], async (req, { user }) => {
  const b = await body<{ programId?: string; term?: number; section?: string; studentIds?: string[] }>(req);
  if (!b.programId || !b.term) throw badRequest('Choose the program and the semester/year to promote');
  const program = await assertProgram(user, b.programId);
  const term = Number(b.term);

  const where = {
    programId: program.id,
    term,
    status: 'active' as const,
    ...(b.section ? { section: b.section } : {}),
    ...(Array.isArray(b.studentIds) && b.studentIds.length ? { id: { in: b.studentIds } } : {}),
  };

  if (term >= program.totalTerms) {
    const { count } = await prisma.student.updateMany({ where, data: { status: 'graduated' } });
    await audit({ user, req, action: 'graduate', entity: 'student', entityId: program.id, summary: `Graduated ${count} student(s) of ${program.title}, term ${term}` });
    return { promoted: 0, graduated: count };
  }
  const { count } = await prisma.student.updateMany({ where, data: { term: term + 1 } });
  await audit({ user, req, action: 'promote', entity: 'student', entityId: program.id, summary: `Promoted ${count} student(s) of ${program.title} from term ${term} to ${term + 1}` });
  return { promoted: count, graduated: 0 };
});
