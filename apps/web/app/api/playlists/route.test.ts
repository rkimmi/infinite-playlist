import { ConflictError } from "@infinite-playlist/db/errors";
import { beforeEach, describe, expect, it, vi } from "vitest";

const queries = vi.hoisted(() => ({ createPlaylist: vi.fn() }));
const session = vi.hoisted(() => ({ user: { id: "signed-in-user" } }));

vi.mock("@infinite-playlist/db/queries", () => queries);
vi.mock("@/lib/api/with-session", () => ({
  withSession:
    (handler: (request: Request, session: unknown) => Promise<Response>) => (request: Request) =>
      handler(request, session),
}));

import { POST } from "./route";

const playlist = { id: "0b0e7a54-3c0f-4f0e-9a51-0d8f5f3c2b11", name: "Mix", description: "" };

const create = (body: string) =>
  POST(new Request("http://localhost/api/playlists", { method: "POST", body }), undefined);

describe("POST /api/playlists", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    queries.createPlaylist.mockResolvedValue(playlist);
  });

  it("passes the playlist and signed-in user to the query and returns the record", async () => {
    const res = await create(JSON.stringify({ ...playlist, name: " Mix " }));

    expect(queries.createPlaylist).toHaveBeenCalledWith(playlist, session.user.id);
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual(playlist);
  });

  it.each([
    ["a blank name", JSON.stringify({ ...playlist, name: "  " })],
    ["an id that isn't a uuid", JSON.stringify({ ...playlist, id: "abc" })],
    ["a body that isn't JSON", "nope"],
  ])("refuses %s", async (_case, body) => {
    const res = await create(body);

    expect(queries.createPlaylist).not.toHaveBeenCalled();
    expect(res.status).toBe(400);
  });

  it("returns a 409 on a conflict error", async () => {
    queries.createPlaylist.mockRejectedValue(new ConflictError());

    expect((await create(JSON.stringify(playlist))).status).toBe(409);
  });
});
