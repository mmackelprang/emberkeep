// Response shapes shared by the Worker and the browser.

export interface MetaResponse {
  /** The in-game title, from settings.game_title. */
  title: string;
  /** Number of migrations applied to this database. */
  migrations: number;
}

export interface ErrorResponse {
  error: string;
  message: string;
}
