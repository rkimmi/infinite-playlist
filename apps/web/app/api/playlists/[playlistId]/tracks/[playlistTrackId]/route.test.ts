import { beforeEach, describe, expect, it, vi } from "vitest";

const queries = vi.hoisted(() => ({ removePlaylistTrack: vi.fn() }));
const session = vi.hoisted(() => ({ user: { id: "signed-in-user" } }));

vi.mock("@infinite-playlist/db/queries", () => queries);
vi.mock("@/lib/api/with-session", () => ({
  withSession:
    (handler: (request: Request, session: unknown, context: unknown) => Promise<Response>) =>
    (request: Request, context: unknown) =>
      handler(request, session, context),
}));

import { DELETE } from "./route";

const playlistId = "0b0e7a54-3c0f-4f0e-9a51-0d8f5f3c2b11";
const playlistTrackId = "5a1f3f0e-8f43-4c55-8a53-2f1f0b7f6c22";

const remove = (ids: { playlistId: string; playlistTrackId: string }) =>
  DELETE(new Request("http://localhost", { method: "DELETE" }), { params: Promise.resolve(ids) });

describe("DELETE /api/playlists/[playlistId]/tracks/[playlistTrackId]", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("passes the ids and signed-in user to the query and returns a 204 on success", async () => {
    const res = await remove({ playlistId, playlistTrackId });

    expect(queries.removePlaylistTrack).toHaveBeenCalledWith(playlistId, playlistTrackId, session.user.id);
    expect(res.status).toBe(204);
  });

  it.each([
    ["playlist", { playlistId: "abc", playlistTrackId }],
    ["playlist track", { playlistId, playlistTrackId: "abc" }],
  ])("returns a 404 for a %s id that isn't a uuid", async (_case, ids) => {
    const res = await remove(ids);

    expect(queries.removePlaylistTrack).not.toHaveBeenCalled();
    expect(res.status).toBe(404);
  });
});
