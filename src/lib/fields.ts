import slugifyLib from 'slugify';
import { Prisma } from '@/generated/prisma/client';
import { badRequest } from './http';

/**
 * Field specs whitelist and coerce request bodies before they reach Prisma.
 * Anything not in the spec is dropped, so clients can send whole records back.
 */
export type FieldType =
  | 'string'      // trimmed string, '' allowed
  | 'required'    // trimmed string, must not be empty
  | 'int'
  | 'float'
  | 'floatOrNull' // '' → null
  | 'bool'
  | 'date'        // '' → null
  | 'json'        // asset / array / object — stored as-is, '' → null
  | 'ref'         // foreign key id, '' → null
  | readonly string[]; // enum — value must be one of these

export type Spec = Record<string, FieldType>;

const isEmpty = (v: unknown) => v === '' || v === null || v === undefined;

function coerce(name: string, type: FieldType, v: unknown): unknown {
  if (Array.isArray(type)) {
    if (isEmpty(v)) return undefined;
    if (!type.includes(String(v))) throw badRequest(`${name} must be one of: ${type.join(', ')}`);
    return String(v);
  }
  switch (type) {
    case 'string': return isEmpty(v) ? '' : String(v).trim();
    case 'required': {
      const s = isEmpty(v) ? '' : String(v).trim();
      if (!s) throw badRequest(`${name} is required`);
      return s;
    }
    case 'int': {
      if (isEmpty(v)) return 0;
      const n = Number(v);
      if (!Number.isFinite(n)) throw badRequest(`${name} must be a number`);
      return Math.trunc(n);
    }
    case 'float': {
      if (isEmpty(v)) return 0;
      const n = Number(v);
      if (!Number.isFinite(n)) throw badRequest(`${name} must be a number`);
      return n;
    }
    case 'floatOrNull': {
      if (isEmpty(v)) return null;
      const n = Number(v);
      if (!Number.isFinite(n)) throw badRequest(`${name} must be a number`);
      return n;
    }
    case 'bool': return v === true || v === 'true' || v === 1 || v === '1' || v === 'on';
    case 'date': {
      if (isEmpty(v)) return null;
      const d = new Date(String(v));
      if (Number.isNaN(d.getTime())) throw badRequest(`${name} is not a valid date`);
      return d;
    }
    case 'json': return isEmpty(v) ? Prisma.DbNull : v; // nullable Json columns need DbNull, not null
    case 'ref': return isEmpty(v) ? null : String(v);
    default: return v;
  }
}

/**
 * partial = true (updates): only fields present in the body are touched.
 * partial = false (creates): missing 'required' fields fail validation.
 */
export function pick(body: Record<string, unknown>, spec: Spec, partial = false) {
  const out: Record<string, unknown> = {};
  for (const [name, type] of Object.entries(spec)) {
    if (!(name in body)) {
      if (!partial && type === 'required') throw badRequest(`${name} is required`);
      continue;
    }
    const value = coerce(name, type, body[name]);
    if (value !== undefined) out[name] = value;
  }
  return out;
}

/** "Admissions open!" → "admissions-open-m3k9x2a1" (suffix keeps slugs unique) */
export function makeSlug(text: string) {
  const base = slugifyLib(String(text || ''), { lower: true, strict: true }).slice(0, 60) || 'item';
  const stamp = Date.now().toString(36).slice(-4);
  const rand = Math.random().toString(36).slice(2, 6);
  return `${base}-${stamp}${rand}`;
}
