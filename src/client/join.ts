// Personal links look like https://<site>/#join=<token>. The fragment never reaches the server
// or its logs. We read it, then remove it from the address bar before doing anything else, so it
// doesn't linger in history, bookmarks or over-the-shoulder views.

interface Loc { hash: string; pathname: string; search: string }
interface Hist { replaceState(data: unknown, unused: string, url: string): void }

/**
 * Returns the token from a join link and clears it from the address bar.
 * null: there was no join link. "": there was one, but it's malformed (still cleared).
 */
export const takeJoinToken = (loc: Loc, hist: Hist): string | null => {
  const hash = loc.hash; // read first: in a browser, location changes as soon as replaceState runs
  if (!hash.startsWith("#join=")) return null;
  hist.replaceState(null, "", loc.pathname + loc.search);
  const token = hash.slice("#join=".length);
  return /^[A-Za-z0-9_-]{43}$/.test(token) ? token : "";
};
