// Response shapes shared by the Worker and the browser.
import type { Role } from "./people.ts";

export interface ErrorResponse {
  error: string;
  message: string;
}

export interface Me {
  id: number;
  name: string;
  role: Role;
}

export interface StateResponse {
  me: Me;
  /** The in-game title, from settings.game_title. */
  title: string;
}

export interface PeopleResponse {
  people: Me[];
}

export interface LinkResponse {
  /** The new personal link. Shown once; never stored. */
  link: string;
}
