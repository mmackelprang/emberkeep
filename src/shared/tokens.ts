// Link tokens and session ids: 32 random bytes, base64url. Only SHA-256 hashes are stored.
// Web Crypto only, so this runs in the Worker, in tests and in Node scripts.

const b64url = (bytes: Uint8Array): string =>
  btoa(String.fromCharCode(...bytes)).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");

export const newToken = (): string => b64url(crypto.getRandomValues(new Uint8Array(32)));

/** A well-formed token: 43 base64url characters. Anything else is rejected before hashing. */
export const isTokenShape = (s: unknown): s is string => typeof s === "string" && /^[A-Za-z0-9_-]{43}$/.test(s);

export const sha256Hex = async (s: string): Promise<string> => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
};

/** The personal link for a token. The token travels in the fragment, which never reaches server logs. */
export const joinLink = (site: string, token: string): string => `${site.replace(/\/+$/, "")}/#join=${token}`;
