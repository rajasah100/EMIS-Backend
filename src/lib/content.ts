import type { Role } from '@/shared/types';
import { prisma } from './prisma';
import { conflict } from './http';
import type { Spec } from './fields';
import {
  departmentSpec, downloadSpec, gallerySpec, noticeSpec, popupSpec, postSpec, programSpec, slideSpec,
} from './specs';

/** The subset of a Prisma model delegate the generic CRUD needs */
/* eslint-disable @typescript-eslint/no-explicit-any */
export interface Delegate {
  findMany(args: any): Promise<any[]>;
  findFirst(args: any): Promise<any>;
  count(args: any): Promise<number>;
  create(args: any): Promise<any>;
  update(args: any): Promise<any>;
  delete(args: any): Promise<any>;
}
/* eslint-enable @typescript-eslint/no-explicit-any */

export interface Resource {
  delegate: () => Delegate;
  spec: Spec;
  slug: boolean;
  orderBy: Record<string, 'asc' | 'desc'>[];
  filters: string[];
  search: string[];
  write: Role[];
  include?: Record<string, unknown>;
  /** extra where for public reads, from query params */
  publicWhere?: (q: URLSearchParams) => Record<string, unknown>;
  beforeDelete?: (id: string) => Promise<void>;
}

const CONTENT: Role[] = ['admin', 'editor'];
const ACADEMIC: Role[] = ['admin', 'editor', 'emis'];

export const resources: Record<string, Resource> = {
  notices: {
    delegate: () => prisma.notice,
    spec: noticeSpec,
    slug: true,
    orderBy: [{ pinned: 'desc' }, { publishedAt: 'desc' }],
    filters: ['category'],
    search: ['title', 'body'],
    write: CONTENT,
  },
  programs: {
    delegate: () => prisma.program,
    spec: programSpec,
    slug: true,
    orderBy: [{ order: 'asc' }, { title: 'asc' }],
    filters: ['level', 'departmentId'],
    search: ['title', 'summary', 'code'],
    write: ACADEMIC,
    include: { department: { select: { id: true, title: true } } },
    beforeDelete: async (id) => {
      const [students, exams] = await Promise.all([
        prisma.student.count({ where: { programId: id } }),
        prisma.exam.count({ where: { programId: id } }),
      ]);
      if (students || exams) {
        throw conflict(`This program has ${students} student(s) and ${exams} exam(s) — hide it instead of deleting`);
      }
    },
  },
  departments: {
    delegate: () => prisma.department,
    spec: departmentSpec,
    slug: true,
    orderBy: [{ order: 'asc' }, { title: 'asc' }],
    filters: ['kind'],
    search: ['title'],
    write: ACADEMIC,
    beforeDelete: async (id) => {
      const [students, staff, programs] = await Promise.all([
        prisma.student.count({ where: { departmentId: id } }),
        prisma.staff.count({ where: { departmentId: id } }),
        prisma.program.count({ where: { departmentId: id } }),
      ]);
      if (students || staff || programs) {
        throw conflict('Students, staff or programs still belong to this department — move them first, or hide it');
      }
    },
  },
  slides: {
    delegate: () => prisma.slide,
    spec: slideSpec,
    slug: false,
    orderBy: [{ order: 'asc' }, { createdAt: 'desc' }],
    filters: [],
    search: ['title'],
    write: CONTENT,
  },
  posts: {
    delegate: () => prisma.post,
    spec: postSpec,
    slug: true,
    orderBy: [{ publishedAt: 'desc' }],
    filters: ['type'],
    search: ['title', 'summary', 'body'],
    write: CONTENT,
  },
  gallery: {
    delegate: () => prisma.galleryItem,
    spec: gallerySpec,
    slug: false,
    orderBy: [{ order: 'asc' }, { createdAt: 'desc' }],
    filters: ['album'],
    search: ['title', 'album'],
    write: CONTENT,
  },
  downloads: {
    delegate: () => prisma.download,
    spec: downloadSpec,
    slug: false,
    orderBy: [{ order: 'asc' }, { createdAt: 'desc' }],
    filters: ['category'],
    search: ['title'],
    write: CONTENT,
  },
  popups: {
    delegate: () => prisma.popup,
    spec: popupSpec,
    slug: false,
    orderBy: [{ createdAt: 'desc' }],
    filters: [],
    search: ['title'],
    write: CONTENT,
    // ?active=1 → only popups inside their date window
    publicWhere: (q) => {
      if (q.get('active') !== '1') return {};
      const now = new Date();
      return {
        AND: [
          { OR: [{ startsAt: null }, { startsAt: { lte: now } }] },
          { OR: [{ endsAt: null }, { endsAt: { gte: now } }] },
        ],
      };
    },
  },
};
