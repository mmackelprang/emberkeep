import type { Context } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import type { ErrorResponse } from "../shared/api.ts";

/** Errors look like { error, message }. Messages are plain words and never contain family data. */
export const fail = (c: Context, status: ContentfulStatusCode, error: string, message: string) =>
  c.json<ErrorResponse>({ error, message }, status);

export const SIGNED_OUT_MESSAGE = "Ask your family for your link.";
