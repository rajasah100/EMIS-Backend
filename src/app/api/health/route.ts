import { prisma } from '@/lib/prisma';
import { json } from '@/lib/http';

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return json({ ok: true, db: 'up', time: new Date().toISOString() });
  } catch {
    return json({ ok: false, db: 'down', time: new Date().toISOString() }, 503);
  }
}
