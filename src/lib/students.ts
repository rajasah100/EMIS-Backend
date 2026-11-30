import type { SessionUser } from '@/shared/types';
import type { Prisma } from '@/generated/prisma/client';
import { prisma } from './prisma';
import { badRequest, forbidden } from './http';
import { isCentral, studentScope } from './scope';
import { bsString, parseBS } from '@/shared/bs';

export const studentInclude = {
  program: { select: { id: true, title: true } },
  department: { select: { id: true, title: true } },
} satisfies Prisma.StudentInclude;

/** Where clause for the student list, from query params */
export function studentWhere(u: SessionUser, q: URLSearchParams): Prisma.StudentWhereInput {
  const where: Prisma.StudentWhereInput = { ...studentScope(u) };
  if (q.get('departmentId') && isCentral(u)) where.departmentId = q.get('departmentId');
  if (q.get('programId')) where.programId = q.get('programId');
  if (q.get('term')) where.term = Number(q.get('term'));
  if (q.get('section')) where.section = q.get('section')!;
  if (q.get('batch')) where.batch = q.get('batch')!;
  if (q.get('status')) where.status = q.get('status') as Prisma.StudentWhereInput['status'];
  if (q.get('gender')) where.gender = q.get('gender') as Prisma.StudentWhereInput['gender'];
  if (q.get('ethnicity')) where.ethnicity = q.get('ethnicity')!;
  if (q.get('active') === '1') where.status = 'active';
  const search = q.get('q')?.trim();
  if (search) {
    where.OR = [
      { name: { contains: search, mode: 'insensitive' } },
      { studentId: { contains: search, mode: 'insensitive' } },
      { rollNo: { contains: search, mode: 'insensitive' } },
      { symbolNo: { contains: search, mode: 'insensitive' } },
      { tuRegNo: { contains: search, mode: 'insensitive' } },
      { phone: { contains: search } },
    ];
  }
  return where;
}

/**
 * Fills departmentId from the program when it is missing, and pins department
 * accounts to their own department (and to programs inside it).
 */
export async function normaliseStudent(u: SessionUser, data: Record<string, unknown>, partial: boolean) {
  if (data.programId) {
    const program = await prisma.program.findUnique({ where: { id: String(data.programId) } });
    if (!program) throw badRequest('Program not found');
    if (u.role === 'department' && program.departmentId !== u.departmentId) {
      throw forbidden('That program belongs to another department');
    }
    if (!data.departmentId && program.departmentId) data.departmentId = program.departmentId;
  }
  if (u.role === 'department') {
    if (partial) delete data.departmentId;
    else data.departmentId = u.departmentId;
  }
  // keep the AD and BS dates of birth in step: whichever one is given fills the other
  if (data.dateOfBirth instanceof Date) {
    data.dobBs = bsString(data.dateOfBirth);
  } else if (typeof data.dobBs === 'string' && data.dobBs && !data.dateOfBirth) {
    const ad = parseBS(data.dobBs);
    if (!ad) throw badRequest(`Date of birth (BS) "${data.dobBs}" is not a valid date — use YYYY-MM-DD, e.g. 2062-04-15`);
    data.dateOfBirth = new Date(`${ad}T00:00:00Z`);
    data.dobBs = bsString(ad);
  }
  return data;
}
