"use client";

import { useEffect, useState } from "react";
import type { Playlist } from "@infinite-playlist/db/types";

const STORAGE_KEY = "sync-spike:playlist:v2";

export function usePersistedPlaylist(say: (msg: string) => void) {
  const [playlist, setPlaylist] = useState<Playlist | null>(null);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        const restored = JSON.parse(stored) as Playlist;
        setPlaylist(restored);
        say(`restored playlist "${restored.name}" (${restored.tracks.length} tracks)`);
      }
    } catch (err) {
      say(`failed to restore playlist: ${(err as Error).message}`);
    }
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (playlist) localStorage.setItem(STORAGE_KEY, JSON.stringify(playlist));
    else localStorage.removeItem(STORAGE_KEY);
  }, [playlist, hydrated]);

  return [playlist, setPlaylist] as const;
}
