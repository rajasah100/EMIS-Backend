import type { SessionUser } from '@/shared/types';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from './prisma';
import { forbidden, notFound } from './http';

/**
 * Who sees what:
 *  admin, emis   → every department
 *  department    → only its own department's programs, students, receipts
 *  teacher       → only the subjects (and sections) assigned to them
 */

export const isCentral = (u: SessionUser) => u.role === 'admin' || u.role === 'emis';

function deptId(u: SessionUser) {
  if (!u.departmentId) throw forbidden('This account is not linked to a department');
  return u.departmentId;
}

export function studentScope(u: SessionUser): Prisma.StudentWhereInput {
  if (isCentral(u)) return {};
  if (u.role === 'department') return { departmentId: deptId(u) };
  throw forbidden();
}

export function programScope(u: SessionUser): Prisma.ProgramWhereInput {
  if (isCentral(u) || u.role === 'editor' || u.role === 'teacher') return {};
  if (u.role === 'department') return { departmentId: deptId(u) };
  throw forbidden();
}

export function receiptScope(u: SessionUser): Prisma.FeeReceiptWhereInput {
  if (u.role === 'admin') return {};
  if (u.role === 'department') return { departmentId: deptId(u) };
  throw forbidden();
}

/** Throws unless the user may work with this program's classes and exams */
export async function assertProgram(u: SessionUser, programId: string) {
  const program = await prisma.program.findUnique({ where: { id: programId } });
  if (!program) throw notFound('Program not found');
  if (u.role === 'department' && program.departmentId !== deptId(u)) throw forbidden();
  return program;
}

/** Subjects a teacher account is assigned to (empty for teachers with no staff link) */
export async function teacherAssignments(u: SessionUser) {
  if (!u.staffId) return [];
  return prisma.teachingAssignment.findMany({
    where: { staffId: u.staffId },
    include: { subject: { include: { program: { select: { id: true, title: true } } } } },
  });
}

/**
 * Throws unless the user may take attendance / enter marks for this class.
 * Teachers need a matching assignment (an assignment with no section covers every section).
 */
export async function assertClass(
  u: SessionUser,
  { programId, subjectId, section = '' }: { programId: string; subjectId?: string | null; section?: string },
) {
  if (u.role === 'teacher') {
    if (!subjectId) throw forbidden('Choose one of your subjects');
    const mine = await teacherAssignments(u);
    const ok = mine.some((a) => a.subjectId === subjectId
      && a.subject.programId === programId
      && (!a.section || a.section === section));
    if (!ok) throw forbidden('This subject is not assigned to you');
    return;
  }
  if (isCentral(u) || u.role === 'department') {
    await assertProgram(u, programId);
    return;
  }
  throw forbidden();
}
