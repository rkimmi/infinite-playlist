import { auth, listAuthorisedProviders } from "@infinite-playlist/auth";
import { getPlaylist } from "@infinite-playlist/db/queries";
import { parsePlaylistId } from "@infinite-playlist/db/types";
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { toMusicProvider } from "@infinite-playlist/shared-types";
import PlaylistEditor from "../playlist-editor";

type PageProps = { params: Promise<{ playlistId: string }> };

export default async function PlaylistPage({ params }: PageProps) {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });

  if (!session) {
    redirect("/");
  }

  const playlistId = parsePlaylistId((await params).playlistId);
  const playlist = playlistId ? await getPlaylist(playlistId, session.user.id) : null;
  if (!playlist) notFound();

  const authorisedProviders = await listAuthorisedProviders(session.user.id);

  const lastLoginProvider = toMusicProvider(session.user?.lastLoginMethod);
  const currentProvider =
    authorisedProviders.find((p) => p === lastLoginProvider) ??
    authorisedProviders[0] ??
    null;

  return (
    <PlaylistEditor
      initialPlaylist={playlist}
      currentProvider={currentProvider}
      authorisedProviders={authorisedProviders}
    />
  );
}
