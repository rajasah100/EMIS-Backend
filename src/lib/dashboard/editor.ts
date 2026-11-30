import { prisma } from '@/lib/prisma';
import { getSettings } from '@/lib/settings';
import type { DashAlert, Dashboard, SessionUser } from '@/shared/types';
import { alertIf, count, currentYear, daysAgo, plural, startOfDay, startOfMonth } from './common';

const short = (d: Date) => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' });

/** Website editor: keep the public site fresh */
export async function editorDashboard(user: SessionUser): Promise<Dashboard> {
  const now = new Date();
  const [year, settings, noticesMonth, unread, upcoming, photos, lastNotice, notices, messages, activePopup,
    hiddenNotices, hiddenPosts, hiddenGallery] = await Promise.all([
    currentYear(),
    getSettings(),
    prisma.notice.count({ where: { publishedAt: { gte: startOfMonth() } } }),
    prisma.message.count({ where: { read: false } }),
    prisma.post.count({ where: { type: 'event', published: true, eventDate: { gte: startOfDay() } } }),
    prisma.galleryItem.count({ where: { published: true } }),
    prisma.notice.findFirst({ where: { published: true }, orderBy: { publishedAt: 'desc' }, select: { publishedAt: true } }),
    prisma.notice.findMany({ orderBy: { publishedAt: 'desc' }, take: 5, select: { title: true, category: true, publishedAt: true, published: true } }),
    prisma.message.findMany({ orderBy: { createdAt: 'desc' }, take: 5, select: { name: true, subject: true, createdAt: true, read: true } }),
    prisma.popup.count({
      where: {
        published: true,
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
        ],
      },
    }),
    prisma.notice.count({ where: { published: false } }),
    prisma.post.count({ where: { published: false } }),
    prisma.galleryItem.count({ where: { published: false } }),
  ]);

  const hidden = hiddenNotices + hiddenPosts + hiddenGallery;
  const stale = !lastNotice || lastNotice.publishedAt < daysAgo(14);
  const list = (v: unknown) => (Array.isArray(v) ? v.length : 0);
  const emptySections = [
    !list(settings.reasons) && '“Why choose us”',
    !list(settings.testimonials) && 'testimonials',
    !settings.chiefMessage && 'Chief’s message',
    !settings.introduction && 'introduction',
  ].filter(Boolean) as string[];

  const alerts: DashAlert[] = [];
  if (stale) {
    alerts.push({ label: 'No notice in the last 14 days — the website looks inactive', href: '/content/notices', level: 'warn' });
  }
  alertIf(alerts, unread, `${plural(unread, 'unread message')} from visitors`, '/messages');
  if (!activePopup) alerts.push({ label: 'No popup is showing on the website right now', href: '/content/popups', level: 'info' });
  alertIf(alerts, hidden, `${plural(hidden, 'hidden item')} (notices, news, photos) not visible on the site`, '/content/notices', 'info');
  if (emptySections.length) {
    alerts.push({ label: `Homepage still missing: ${emptySections.join(', ')}`, href: '/settings', level: 'info' });
  }

  return {
    role: user.role,
    year: year?.name ?? null,
    cards: [
      { label: 'Notices this month', value: count(noticesMonth), sub: lastNotice ? `last one ${short(lastNotice.publishedAt)}` : 'none yet', tone: stale ? 'warn' : undefined, href: '/content/notices' },
      { label: 'Unread messages', value: count(unread), tone: unread ? 'warn' : 'ok', href: '/messages' },
      { label: 'Upcoming events', value: count(upcoming), href: '/content/posts' },
      { label: 'Gallery photos', value: count(photos), href: '/content/gallery' },
    ],
    charts: [],
    alerts,
    lists: [
      {
        title: 'Latest notices',
        href: '/content/notices',
        empty: 'No notices yet.',
        rows: notices.map((n) => ({
          title: n.title, meta: `${n.category} · ${short(n.publishedAt)}`,
          value: n.published ? undefined : 'Hidden', tone: n.published ? undefined : 'warn', href: '/content/notices',
        })),
      },
      {
        title: 'Latest messages',
        href: '/messages',
        empty: 'No messages yet.',
        rows: messages.map((m) => ({
          title: m.subject || '(no subject)', meta: `${m.name} · ${short(m.createdAt)}`,
          value: m.read ? undefined : 'New', tone: m.read ? undefined : 'info', href: '/messages',
        })),
      },
    ],
    actions: [
      { label: '+ Notice', href: '/content/notices', primary: true },
      { label: '+ News / event', href: '/content/posts' },
      { label: '+ Gallery photo', href: '/content/gallery' },
      { label: 'Website settings', href: '/settings' },
    ],
  };
}
