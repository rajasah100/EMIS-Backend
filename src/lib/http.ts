import { NextResponse, type NextRequest } from 'next/server';
import type { Role, SessionUser } from '@/shared/types';
import { Prisma } from '@/generated/prisma/client';
import { currentUser } from './auth';

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export const badRequest = (msg: string) => new ApiError(400, msg);
export const forbidden = (msg = 'You do not have permission to do that') => new ApiError(403, msg);
export const notFound = (msg = 'Not found') => new ApiError(404, msg);
export const conflict = (msg: string) => new ApiError(409, msg);

/** Prisma returns Decimal objects for money; the API always sends plain numbers */
export function serialize(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Prisma.Decimal.isDecimal(value)) return Number(value);
  if (value instanceof Date) return value.toISOString();
  if (Array.isArray(value)) return value.map(serialize);
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) out[k] = serialize(v);
    return out;
  }
  return value;
}

export const json = (data: unknown, status = 200) => NextResponse.json(serialize(data), { status });

function errorResponse(err: unknown) {
  if (err instanceof ApiError) return json({ message: err.message }, err.status);
  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      const target = (err.meta?.target as string[] | undefined)?.join(', ');
      return json({ message: `That ${target || 'value'} is already in use` }, 409);
    }
    if (err.code === 'P2025') return json({ message: 'Not found' }, 404);
    if (err.code === 'P2003') return json({ message: 'This record is linked to other records' }, 409);
  }
  if (err instanceof Prisma.PrismaClientValidationError) {
    console.error(err);
    return json({ message: 'Some of the submitted values are not valid' }, 400);
  }
  console.error(err);
  return json({ message: 'Something went wrong on the server' }, 500);
}

type Params = Record<string, string>;
type Handler<U> = (req: NextRequest, ctx: { params: Params; user: U }) => Promise<unknown>;
type RouteFn = (req: NextRequest, ctx: { params: Promise<Params> }) => Promise<Response>;

function wrap<U>(resolveUser: (req: NextRequest) => Promise<U>, fn: Handler<U>): RouteFn {
  return async (req, ctx) => {
    try {
      const params = ctx?.params ? await ctx.params : {};
      const user = await resolveUser(req);
      const result = await fn(req, { params, user });
      return result instanceof Response ? result : json(result ?? { ok: true });
    } catch (err) {
      return errorResponse(err);
    }
  };
}

/** Route anyone can call; `user` is set when a valid session is present */
export const open = (fn: Handler<SessionUser | null>) => wrap(currentUser, fn);

/** Route that needs a login, optionally limited to some roles */
export function authed(roles: Role[] | 'any', fn: Handler<SessionUser>) {
  return wrap(async (req) => {
    const user = await currentUser(req);
    if (!user) throw new ApiError(401, 'Please log in again');
    if (roles !== 'any' && !roles.includes(user.role)) throw forbidden();
    return user;
  }, fn);
}

export async function body<T = Record<string, unknown>>(req: NextRequest): Promise<T> {
  try {
    return (await req.json()) as T;
  } catch {
    throw badRequest('The request body must be JSON');
  }
}

export const query = (req: NextRequest) => req.nextUrl.searchParams;

export function intParam(v: string | null, fallback: number, max = Number.MAX_SAFE_INTEGER) {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? Math.min(Math.floor(n), max) : fallback;
}

/** Start and end of a yyyy-mm-dd day, or null when the value is not a date */
export function dayRange(from?: string | null, to?: string | null) {
  const range: { gte?: Date; lte?: Date } = {};
  if (from) { const d = new Date(from); if (!Number.isNaN(d.getTime())) range.gte = d; }
  if (to) {
    const d = new Date(to);
    if (!Number.isNaN(d.getTime())) { d.setUTCHours(23, 59, 59, 999); range.lte = d; }
  }
  return Object.keys(range).length ? range : undefined;
}

export function clientIp(req: NextRequest) {
  return (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';
}
