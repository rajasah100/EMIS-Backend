import type { SessionUser } from '@/shared/types';
import { prisma } from './prisma';
import { notFound } from './http';
import { assertProgram } from './scope';

/** A fee structure the user's department may manage */
export async function ownStructure(user: SessionUser, id: string) {
  const s = await prisma.feeStructure.findUnique({ where: { id } });
  if (!s) throw notFound('Fee structure not found');
  await assertProgram(user, s.programId);
  return s;
}
