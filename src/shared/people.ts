// People and roles (docs/SPEC.md section 2).

export const ROLES = ["hero", "parent", "grandparent"] as const;
export type Role = (typeof ROLES)[number];
export const isRole = (v: unknown): v is Role => typeof v === "string" && (ROLES as readonly string[]).includes(v);

export const NAME_MAX = 40;
// eslint-disable-next-line no-control-regex -- rejecting control characters is the point
const CONTROL = /[\u0000-\u001f\u007f]/;

/** A cleaned display name, or null if it isn't acceptable. */
export const cleanName = (v: unknown): string | null => {
  if (typeof v !== "string") return null;
  const name = v.trim();
  return name.length >= 1 && name.length <= NAME_MAX && !CONTROL.test(name) ? name : null;
};

const lit = (v: string) => `'${v.replaceAll("'", "''")}'`;

/** SQL that adds a person with a link hash. Used by scripts/invite.mjs. */
export const inviteStatement = (role: Role, name: string, linkHash: string, now: Date): string =>
  `INSERT INTO people (role, name, link_hash, created_at) VALUES (${lit(role)}, ${lit(name)}, ${lit(linkHash)}, ${lit(now.toISOString())});`;
