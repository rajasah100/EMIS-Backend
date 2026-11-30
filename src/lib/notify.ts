import nodemailer, { type Transporter } from 'nodemailer';

/**
 * Outgoing SMS and email. Configured only through environment variables (see .env.example):
 *  SMS_PROVIDER = sparrow | aakash | log    (log = print to the server console, for testing)
 *  SMS_TOKEN, SMS_FROM (Sparrow sender identity)
 *  SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM
 */

const env = (k: string) => (process.env[k] || '').trim();

export function channelStatus() {
  const provider = env('SMS_PROVIDER').toLowerCase();
  return {
    sms: provider === 'log' || ((provider === 'sparrow' || provider === 'aakash') && !!env('SMS_TOKEN')),
    smsProvider: provider || null,
    email: !!env('SMTP_HOST') && !!env('SMTP_FROM'),
  };
}

/** "+977 98-41234567" → "9841234567"; null when it is not a Nepali mobile number */
export function normalisePhone(raw: string) {
  let d = String(raw || '').replace(/\D/g, '');
  if (d.startsWith('977') && d.length === 13) d = d.slice(3);
  return /^9\d{9}$/.test(d) ? d : null;
}

export const isEmail = (v: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(v || '').trim());

async function postForm(url: string, fields: Record<string, string>) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams(fields).toString(),
    signal: AbortSignal.timeout(20000),
  });
  const text = await res.text();
  return { ok: res.ok, text };
}

export async function sendSms(to: string, text: string) {
  const provider = env('SMS_PROVIDER').toLowerCase();
  switch (provider) {
    case 'log':
      console.log(`[sms → ${to}] ${text}`);
      return;
    case 'sparrow': {
      const r = await postForm('https://api.sparrowsms.com/v2/sms/', {
        token: env('SMS_TOKEN'), from: env('SMS_FROM'), to, text,
      });
      if (!r.ok) throw new Error(`Sparrow SMS: ${r.text.slice(0, 200)}`);
      return;
    }
    case 'aakash': {
      const r = await postForm('https://sms.aakashsms.com/sms/v3/send', { auth_token: env('SMS_TOKEN'), to, text });
      let error = !r.ok;
      try { error ||= JSON.parse(r.text).error === true; } catch { /* non-JSON body: rely on the status */ }
      if (error) throw new Error(`Aakash SMS: ${r.text.slice(0, 200)}`);
      return;
    }
    default:
      throw new Error('SMS is not set up — add SMS_PROVIDER and SMS_TOKEN to backend/.env');
  }
}

let transporter: Transporter | null = null;

export async function sendEmail(to: string, subject: string, text: string) {
  if (!channelStatus().email) throw new Error('Email is not set up — add the SMTP_* settings to backend/.env');
  const port = Number(env('SMTP_PORT')) || 587;
  transporter ??= nodemailer.createTransport({
    host: env('SMTP_HOST'),
    port,
    secure: port === 465,
    auth: env('SMTP_USER') ? { user: env('SMTP_USER'), pass: env('SMTP_PASS') } : undefined,
  });
  await transporter.sendMail({ from: env('SMTP_FROM'), to, subject, text });
}

/** Run `fn` over `items` with at most `limit` in flight — keeps SMS gateways from throttling us */
export async function eachLimited<T>(items: T[], limit: number, fn: (item: T) => Promise<void>) {
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const item = items[next];
      next += 1;
      await fn(item);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
}
