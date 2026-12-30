import { addPlaylistTrack } from "@infinite-playlist/db/queries";
import { newPlaylistTrackSchema, parseUuid } from "@infinite-playlist/db/types";

import { createErrorResponse } from "@/lib/api/create-error-response";
import { withSession } from "@/lib/api/with-session";

type Context = { params: Promise<{ playlistId: string }> };

/** Adds a track to the end of the playlist, returning the saved playlist track record */
export const POST = withSession<Context>(async (request, session, { params }) => {
  const playlistId = parseUuid((await params).playlistId);
  if (!playlistId) {
    return Response.json({ error: "Playlist not found" }, { status: 404 });
  }
  const newPlaylistTrack = newPlaylistTrackSchema.safeParse(await request.json().catch(() => null));
  if (!newPlaylistTrack.success) {
    return Response.json({ error: "Invalid track" }, { status: 400 });
  }

  try {
    const added = await addPlaylistTrack(playlistId, newPlaylistTrack.data, session.user.id);
    return Response.json(added, { status: 201 });
  } catch (err) {
    return createErrorResponse(err);
  }
});
