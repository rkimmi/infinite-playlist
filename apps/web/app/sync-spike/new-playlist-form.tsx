"use client";

import type { NewPlaylist, Playlist } from "@infinite-playlist/db/types";
import { useRouter } from "next/navigation";
import { useState } from "react";

function postPlaylist(newPlaylist: NewPlaylist) {
  return fetch("/api/playlists", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(newPlaylist),
  });
}

export function NewPlaylistForm() {
  const router = useRouter();
  const [id, setId] = useState(() => crypto.randomUUID());
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function createPlaylist() {
    setBusy(true);
    setError(null);
    try {
      const newPlaylist: NewPlaylist = { id, name, description: description.trim() };
      let res = await postPlaylist(newPlaylist);
      if (res.status === 409) {
        // Id conflict (extremely rare): Retry once with a new id.
        const newId = crypto.randomUUID();
        setId(newId);
        res = await postPlaylist({ ...newPlaylist, id: newId });
      }
      if (!res.ok) throw new Error(`Creating playlist failed (${res.status})`);
      const playlist = (await res.json()) as Pick<Playlist, "id">;
      router.push(`/sync-spike/${playlist.id}`);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <form
      style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "1rem 0" }}
      onSubmit={(e) => {
        e.preventDefault();
        void createPlaylist();
      }}
    >
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="playlist name"
      />
      <input
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="description"
      />
      <button type="submit" disabled={busy || !name.trim()}>
        Create playlist
      </button>
      {error && <p style={{ color: "crimson", width: "100%" }}>{error}</p>}
    </form>
  );
}
