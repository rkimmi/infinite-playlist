import { beforeEach, describe, expect, it, vi } from "vitest";

const queries = vi.hoisted(() => ({ addPlaylistTrack: vi.fn() }));
const session = vi.hoisted(() => ({ user: { id: "signed-in-user" } }));

vi.mock("@infinite-playlist/db/queries", () => queries);
vi.mock("@/lib/api/with-session", () => ({
  withSession:
    (handler: (request: Request, session: unknown, context: unknown) => Promise<Response>) =>
    (request: Request, context: unknown) =>
      handler(request, session, context),
}));

import { POST } from "./route";

const playlistId = "0b0e7a54-3c0f-4f0e-9a51-0d8f5f3c2b11";
const newPlaylistTrack = {
  id: "5a1f3f0e-8f43-4c55-8a53-2f1f0b7f6c22",
  track: {
    isrc: "GBAYE0601498",
    name: "Song",
    artistName: "Artist",
    albumName: "Album",
    providerIds: { spotify: "s1" },
  },
};

const add = (body: unknown, id = playlistId) =>
  POST(new Request("http://localhost", { method: "POST", body: JSON.stringify(body) }), {
    params: Promise.resolve({ playlistId: id }),
  });

describe("POST /api/playlists/[playlistId]/tracks", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("passes the track and signed-in user to the query and returns the record", async () => {
    const saved = { ...newPlaylistTrack, playlistId, position: 3 };
    queries.addPlaylistTrack.mockResolvedValue(saved);

    const res = await add(newPlaylistTrack);

    expect(queries.addPlaylistTrack).toHaveBeenCalledWith(playlistId, newPlaylistTrack, session.user.id);
    expect(res.status).toBe(201);
    expect(await res.json()).toEqual(saved);
  });

  it.each([
    ["an empty isrc", { ...newPlaylistTrack, track: { ...newPlaylistTrack.track, isrc: "" } }],
    ["an unknown provider", { ...newPlaylistTrack, track: { ...newPlaylistTrack.track, providerIds: { other: "1" } } }],
    ["no track", { id: newPlaylistTrack.id }],
  ])("returns a 400 for %s", async (_case, body) => {
    const res = await add(body);

    expect(queries.addPlaylistTrack).not.toHaveBeenCalled();
    expect(res.status).toBe(400);
  });

  it("returns a 404 for a playlist id that isn't a uuid", async () => {
    const res = await add(newPlaylistTrack, "abc");

    expect(queries.addPlaylistTrack).not.toHaveBeenCalled();
    expect(res.status).toBe(404);
  });
});
