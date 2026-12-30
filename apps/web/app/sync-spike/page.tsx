import { auth } from "@infinite-playlist/auth";
import { listPlaylists } from "@infinite-playlist/db/queries";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";

import { NewPlaylistForm } from "./new-playlist-form";

export default async function SyncSpike() {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) {
    redirect("/");
  }

  const playlists = await listPlaylists(session.user.id);

  return (
    <main
      style={{
        fontFamily: "system-ui",
        maxWidth: 720,
        margin: "2rem auto",
        padding: "0 1rem",
        width: "100%",
      }}
    >
      <h1>Sync spike</h1>
      <NewPlaylistForm />
      <ul>
        {playlists.map((playlist) => (
          <li key={playlist.id} style={{ margin: "6px 0" }}>
            <Link href={`/sync-spike/${playlist.id}`}>{playlist.name}</Link>
          </li>
        ))}
      </ul>
    </main>
  );
}
