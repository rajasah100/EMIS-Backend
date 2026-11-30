import type { SessionUser } from '@/shared/types';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from './prisma';
import { forbidden, notFound } from './http';
import { assertProgram, teacherAssignments } from './scope';

export const examInclude = {
  program: { select: { id: true, title: true } },
  academicYear: { select: { id: true, name: true } },
  _count: { select: { marks: true } },
} satisfies Prisma.ExamInclude;

/** Loads an exam the user may see; teachers only for programs/terms they teach */
export async function loadExam(user: SessionUser, id: string) {
  const exam = await prisma.exam.findUnique({ where: { id }, include: examInclude });
  if (!exam) throw notFound('Exam not found');
  if (user.role === 'teacher') {
    const mine = await teacherAssignments(user);
    if (!mine.some((a) => a.subject.programId === exam.programId && a.subject.term === exam.term)) throw forbidden();
  } else {
    await assertProgram(user, exam.programId);
  }
  return exam;
}
