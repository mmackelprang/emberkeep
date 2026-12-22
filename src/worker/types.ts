import type { Role } from "../shared/people.ts";

export interface Person {
  id: number;
  role: Role;
  name: string;
}

export interface AppEnv {
  Bindings: Env;
  Variables: {
    /** The signed-in person, or null. Set by the session middleware on every request. */
    person: Person | null;
    /** Hash of the current session id, when signed in. */
    sessionHash: string | null;
  };
}
