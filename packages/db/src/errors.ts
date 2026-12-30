/** An error a query throws on purpose, with the HTTP status a route should respond with. */
export abstract class QueryError extends Error {
  abstract readonly status: number;
}

export class ForbiddenError extends QueryError {
  name = "ForbiddenError";
  readonly status = 403;
}

export class NotFoundError extends QueryError {
  name = "NotFoundError";
  readonly status = 404;
}

export class ConflictError extends QueryError {
  name = "ConflictError";
  readonly status = 409;
}
