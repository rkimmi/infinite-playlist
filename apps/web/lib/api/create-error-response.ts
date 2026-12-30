import { QueryError } from "@infinite-playlist/db/errors";

export function createErrorResponse(err: unknown): Response {
  if (!(err instanceof QueryError)) throw err;
  return Response.json({ error: err.message }, { status: err.status });
}
