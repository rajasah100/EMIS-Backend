import { prisma } from '@/lib/prisma';
import { authed, badRequest, body, intParam, query } from '@/lib/http';
import { getSettings } from '@/lib/settings';
import { channelStatus, eachLimited, sendEmail, sendSms } from '@/lib/notify';
import { MAX_RECIPIENTS, fillTemplate, resolveRecipients, type AudienceInput } from '@/lib/audience';

const ROLES = ['admin', 'emis', 'department'] as const;

/** Sent-message log, plus which channels are configured on the server */
export const GET = authed([...ROLES], async (req, { user }) => {
  const limit = intParam(query(req).get('limit'), 50, 200);
  const items = await prisma.broadcast.findMany({
    where: user.role === 'department' ? { sentBy: user.name } : {},
    orderBy: { createdAt: 'desc' },
    take: limit,
  });
  return { items, total: items.length, channels: channelStatus() };
});

/**
 * POST { channel, subject?, body, audience, programId?, term?, section?, status?, date?, minDue?, custom?, preview? }
 * preview: true → who would receive it (nothing is sent).
 */
export const POST = authed([...ROLES], async (req, { user }) => {
  const b = await body<AudienceInput & { channel?: string; subject?: string; body?: string; preview?: boolean }>(req);
  const channel = b.channel === 'email' ? 'email' : 'sms';
  const text = String(b.body || '').trim();
  const subject = String(b.subject || '').trim();
  if (!text) throw badRequest('Write the message');
  if (channel === 'email' && !subject) throw badRequest('Email needs a subject');

  const { recipients, skipped, label } = await resolveRecipients(user, b, channel);
  const settings = await getSettings();
  const common = { campus: settings.campusNameEn || settings.campusName, date: '', due: '', studentId: '' };
  const render = (vars: Record<string, string>) => fillTemplate(text, { ...common, ...vars });

  if (b.preview) {
    return {
      recipients: recipients.length,
      skipped,
      audience: label,
      sample: recipients.slice(0, 15).map((r) => ({ name: r.name, to: r.to, text: render(r.vars) })),
      channels: channelStatus(),
    };
  }

  if (!recipients.length) throw badRequest('Nobody in this group has a usable contact');
  if (recipients.length > MAX_RECIPIENTS) throw badRequest(`Too many recipients (${recipients.length}) — narrow the group to ${MAX_RECIPIENTS} or fewer`);
  const ready = channelStatus();
  if (!ready[channel]) {
    throw badRequest(channel === 'sms'
      ? 'SMS is not set up on the server — add SMS_PROVIDER and SMS_TOKEN to backend/.env'
      : 'Email is not set up on the server — add the SMTP_* settings to backend/.env');
  }

  let sent = 0;
  const errors: string[] = [];
  await eachLimited(recipients, 5, async (r) => {
    try {
      if (channel === 'sms') await sendSms(r.to, render(r.vars));
      else await sendEmail(r.to, fillTemplate(subject, { ...common, ...r.vars }), render(r.vars));
      sent += 1;
    } catch (err) {
      if (errors.length < 50) errors.push(`${r.to}: ${(err as Error).message}`);
    }
  });

  return prisma.broadcast.create({
    data: {
      channel, audience: label, subject, body: text, recipients: recipients.length,
      sent, failed: recipients.length - sent, errors, sentBy: user.name,
    },
  });
});
