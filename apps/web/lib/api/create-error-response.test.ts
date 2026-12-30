import { ConflictError, ForbiddenError, NotFoundError } from "@infinite-playlist/db/errors";
import { describe, expect, it } from "vitest";

import { createErrorResponse } from "./create-error-response";

describe("createErrorResponse", () => {
  it.each([
    [404, new NotFoundError("missing")],
    [403, new ForbiddenError("not allowed")],
    [409, new ConflictError("taken")],
  ])("returns a %i with the error's message", async (status, err) => {
    const res = createErrorResponse(err);

    expect(res.status).toBe(status);
    expect(await res.json()).toEqual({ error: err.message });
  });

  it("rethrows other errors", () => {
    const err = new Error("database down");

    expect(() => createErrorResponse(err)).toThrow(err);
  });
});
