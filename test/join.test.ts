// The join link's token leaves the address bar before anything else happens.
import { expect, it } from "vitest";
import { takeJoinToken } from "../src/client/join.ts";

// Like a browser: replaceState changes location straight away.
const fake = (hash: string) => {
  const calls: string[] = [];
  const loc = { hash, pathname: "/", search: "" };
  const hist = {
    replaceState: (_d: unknown, _u: string, url: string) => {
      calls.push(url);
      loc.hash = "";
    },
  };
  return { loc, hist, calls };
};

it("takes the token and clears the address bar", () => {
  const token = "A".repeat(43);
  const f = fake(`#join=${token}`);
  expect(takeJoinToken(f.loc, f.hist)).toBe(token);
  expect(f.calls).toEqual(["/"]);
});

it("clears a malformed join link too, and returns no token", () => {
  const f = fake("#join=short");
  expect(takeJoinToken(f.loc, f.hist)).toBe("");
  expect(f.calls).toEqual(["/"]);
});

it("leaves other addresses alone", () => {
  const f = fake("#cards");
  expect(takeJoinToken(f.loc, f.hist)).toBeNull();
  expect(f.calls).toEqual([]);
});
