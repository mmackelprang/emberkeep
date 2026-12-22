// Request body checks. Every body is validated, text is capped at 140 characters, and anything
// unexpected is refused with a plain message (docs/SPEC.md section 6).

import type { Context } from "hono";

export const TEXT_MAX = 140;
// eslint-disable-next-line no-control-regex -- rejecting control characters is the point
const CONTROL = /[\u0000-\u001f\u007f]/;

export class BadRequest extends Error {}

export const readBody = async (c: Context): Promise<Record<string, unknown>> => {
  const body: unknown = await c.req.json().catch(() => null);
  if (typeof body !== "object" || body === null || Array.isArray(body)) throw new BadRequest("Send the details as JSON.");
  return body as Record<string, unknown>;
};

export const text = (v: unknown, what: string, max = TEXT_MAX): string => {
  if (typeof v !== "string") throw new BadRequest(`${what} is missing.`);
  const t = v.trim();
  if (t.length < 1 || t.length > max) throw new BadRequest(`${what} must be 1 to ${max} characters.`);
  if (CONTROL.test(t)) throw new BadRequest(`${what} has characters we can't store.`);
  return t;
};

export const oneOf = <T extends string>(v: unknown, options: readonly T[], what: string): T => {
  if (typeof v !== "string" || !(options as readonly string[]).includes(v)) throw new BadRequest(`${what} isn't one of the choices.`);
  return v as T;
};

export const bool = (v: unknown, what: string): boolean => {
  if (typeof v !== "boolean") throw new BadRequest(`${what} must be yes or no.`);
  return v;
};

export const int = (v: unknown, what: string, min: number, max: number): number => {
  if (typeof v !== "number" || !Number.isInteger(v) || v < min || v > max) throw new BadRequest(`${what} must be a whole number from ${min} to ${max}.`);
  return v;
};

/** A positive id from the URL, or null. */
export const idParam = (raw: string | undefined): number | null => (raw && /^\d{1,9}$/.test(raw) ? Number(raw) : null);

/** Client-generated idempotency key. */
export const requestId = (v: unknown): string => {
  if (typeof v !== "string" || !/^[A-Za-z0-9_-]{16,64}$/.test(v)) throw new BadRequest("Missing request id.");
  return v;
};

/** Only the listed keys may appear. */
export const onlyKeys = (body: Record<string, unknown>, keys: readonly string[]) => {
  const extra = Object.keys(body).filter((k) => !keys.includes(k));
  if (extra.length) throw new BadRequest("Unexpected details in the request.");
};
