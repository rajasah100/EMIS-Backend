import { prisma } from '@/lib/prisma';
import { authed, badRequest, body, clientIp, open } from '@/lib/http';
import { rateLimit } from '@/lib/rateLimit';

/** Contact form — public, rate limited, with a honeypot field */
export const POST = open(async (req) => {
  const b = await body<Record<string, string>>(req);
  if (b.website) return { ok: true }; // honeypot — bots fill every field
  if (!b.name?.trim() || !b.body?.trim()) throw badRequest('Name and message are required');
  const ip = clientIp(req);
  rateLimit(`contact:${ip}`, 8, 60 * 60 * 1000, 'Too many messages sent — please try again later');
  await prisma.message.create({
    data: {
      name: b.name.trim().slice(0, 200),
      email: (b.email || '').trim().slice(0, 200),
      phone: (b.phone || '').trim().slice(0, 50),
      subject: (b.subject || '').trim().slice(0, 300),
      body: b.body.trim().slice(0, 5000),
      ip,
    },
  });
  return { ok: true };
});

export const GET = authed(['admin', 'editor'], async () => {
  const items = await prisma.message.findMany({ orderBy: { createdAt: 'desc' } });
  return { items, total: items.length };
});
