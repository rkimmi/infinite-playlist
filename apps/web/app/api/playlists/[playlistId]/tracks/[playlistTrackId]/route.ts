import { removePlaylistTrack } from "@infinite-playlist/db/queries";
import { parseUuid } from "@infinite-playlist/db/types";

import { createErrorResponse } from "@/lib/api/create-error-response";
import { withSession } from "@/lib/api/with-session";

type Context = { params: Promise<{ playlistId: string; playlistTrackId: string }> };

/** Removes a track from the playlist. */
export const DELETE = withSession<Context>(async (_request, session, { params }) => {
  const ids = await params;
  const playlistId = parseUuid(ids.playlistId);
  const playlistTrackId = parseUuid(ids.playlistTrackId);
  if (!playlistId || !playlistTrackId) {
    return Response.json({ error: "Track not found in playlist" }, { status: 404 });
  }

  try {
    await removePlaylistTrack(playlistId, playlistTrackId, session.user.id);
    return new Response(null, { status: 204 });
  } catch (err) {
    return createErrorResponse(err);
  }
});
