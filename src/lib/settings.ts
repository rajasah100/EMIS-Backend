import { prisma } from './prisma';

export const DEFAULT_STATS = [
  { label: 'Years of educational service', value: '20+' },
  { label: 'Faculty and staff', value: '40+' },
  { label: 'Students', value: '1200+' },
  { label: 'Alumni', value: '5000+' },
];

/** The singleton settings row — created with defaults on first read */
export const getSettings = () => prisma.setting.upsert({
  where: { id: 'site' },
  update: {},
  create: { id: 'site', stats: DEFAULT_STATS },
});
