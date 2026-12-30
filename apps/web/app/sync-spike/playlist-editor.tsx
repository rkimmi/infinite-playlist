"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AudioProviderFactory,
  TrackSearchResult,
} from "@/lib/providers";
import {
  getProviderAuthoriser,
  ProviderAuthoriser,
} from "@/lib/services/provider-auth.service";
import { PlaylistSyncService } from "@/lib/services/playlist-sync.service";
import type { NewPlaylistTrack, Playlist, PlaylistTrack } from "@infinite-playlist/db/types";
import {
  MUSIC_PROVIDER_LABELS,
  MusicProvider,
} from "@infinite-playlist/shared-types";
import { ProviderPicker } from "./provider-picker";
import { TrackSearch } from "./track-search";

const syncService = new PlaylistSyncService();

// The chosen provider, kept so it survives the OAuth redirect when authorising it
const ACTIVE_PROVIDER_KEY = "sync-spike:provider";

type PlaylistEditorProps = {
  initialPlaylist: Playlist;
  currentProvider: MusicProvider | null;
  authorisedProviders: MusicProvider[];
};

export default function PlaylistEditor({
  initialPlaylist,
  currentProvider,
  authorisedProviders,
}: PlaylistEditorProps) {
  const router = useRouter();
  const [log, setLog] = useState<string[]>([]);
  const say = (msg: string) =>
    setLog((prev) => [`${new Date().toLocaleTimeString()}  ${msg}`, ...prev]);

  const [playlist, setPlaylist] = useState(initialPlaylist);
  const [results, setResults] = useState<TrackSearchResult[]>([]);
  const [busy, setBusy] = useState(false);

  // A provider whose authoriser is waiting for the user to continue.
  const [pendingAuth, setPendingAuth] = useState<{
    provider: MusicProvider;
    authoriser: ProviderAuthoriser;
  } | null>(null);

  const [activeProvider, setActiveProvider] = useState(currentProvider);
  const provider = useMemo(
    () => (activeProvider ? AudioProviderFactory.get(activeProvider) : null),
    [activeProvider],
  );
  const activeLabel = activeProvider ? MUSIC_PROVIDER_LABELS[activeProvider] : null;

  useEffect(() => {
    const chosen = localStorage.getItem(ACTIVE_PROVIDER_KEY) as MusicProvider | null;
    if (chosen && authorisedProviders.includes(chosen)) activate(chosen);
  }, [authorisedProviders]);

  function activate(target: MusicProvider) {
    setActiveProvider(target);
    setResults([]);
  }

  async function run(failure: string, task: () => Promise<void>) {
    setBusy(true);
    try {
      await task();
    } catch (err) {
      say(`${failure}: ${(err as Error).message}`);
    } finally {
      setBusy(false);
    }
  }

  function chooseProvider(target: MusicProvider) {
    localStorage.setItem(ACTIVE_PROVIDER_KEY, target);
    setPendingAuth(null);
    if (authorisedProviders.includes(target)) {
      activate(target);
      say(`switched to ${MUSIC_PROVIDER_LABELS[target]}`);
      return;
    }
    authorise(target);
  }

  function authorise(target: MusicProvider) {
    const label = MUSIC_PROVIDER_LABELS[target];
    void run(`authorising ${label} failed`, async () => {
      const authoriser = getProviderAuthoriser(target);
      if (authoriser.prepare) {
        say(`preparing ${label} authorisation...`);
        await authoriser.prepare();
        setPendingAuth({ provider: target, authoriser });
        return;
      }
      say(`authorising ${label}...`);
      await authoriser.authorise();
    });
  }

  function continueAuthorise() {
    if (!pendingAuth) return;
    const { provider: target, authoriser } = pendingAuth;
    const label = MUSIC_PROVIDER_LABELS[target];
    void run(`authorising ${label} failed`, async () => {
      say(`authorising ${label}`);
      await authoriser.authorise();
      setPendingAuth(null);
      say(`${label} authorised`);
      router.refresh();
    });
  }

  async function search(term: string) {
    if (!provider) return;
    try {
      say(`searching ${activeLabel} for "${term}"...`);
      const tracks = await provider.searchTracks(term, null);
      setResults(tracks);
      say(`search "${term}" → ${tracks.length} songs`);
    } catch (err) {
      say(`search failed: ${(err as Error).message}`);
    }
  }

  function addTrack(result: TrackSearchResult) {
    const name = result.attributes.name;
    void run(`adding "${name}" failed`, async () => {
      // TODO handle idempotency: reuse this id when retrying a failed add, so the track isn't added twice
      const newPlaylistTrack: NewPlaylistTrack = {
        id: crypto.randomUUID(),
        track: {
          isrc: result.isrc,
          name,
          artistName: result.attributes.artistName ?? "",
          albumName: result.attributes.albumName ?? "",
          providerIds: { [result.provider]: result.id },
        },
      };
      const res = await fetch(`/api/playlists/${playlist.id}/tracks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(newPlaylistTrack),
      });
      if (!res.ok) throw new Error(`request failed (${res.status})`);
      const added = (await res.json()) as PlaylistTrack;
      setPlaylist((prev) => ({
        ...prev,
        tracks: [...prev.tracks, added].sort((a, b) => a.position - b.position),
      }));
      say(`＋ added "${name}"`);
    });
  }

  function removeTrack({ id, track }: PlaylistTrack) {
    void run(`removing "${track.name}" failed`, async () => {
      const res = await fetch(`/api/playlists/${playlist.id}/tracks/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error(`request failed (${res.status})`);
      setPlaylist((prev) => ({
        ...prev,
        tracks: prev.tracks.filter((t) => t.id !== id).map((t, i) => ({ ...t, position: i })),
      }));
      say(`removed "${track.name}"`);
    });
  }

  function sync() {
    if (!activeProvider) return;
    const target = activeProvider;
    const label = MUSIC_PROVIDER_LABELS[target];
    void run(`sync to ${label} failed`, async () => {
      const unmatched = playlist.tracks.filter((t) => !t.track.providerIds[target]).length;
      say(
        `syncing "${playlist.name}" to ${label}` +
          (unmatched ? `, matching ${unmatched} tracks...` : "..."),
      );

      const { playlistId, tracks, missingTracks } = await syncService.syncPlaylist(playlist, target);

      if (missingTracks.length) {
        say(
          `${missingTracks.length} tracks not found on ${label}: ` +
            missingTracks.map((t) => t.track.name).join(", "),
        );
      }

      setPlaylist((prev) => ({
        ...prev,
        tracks,
        providers: [
          ...prev.providers.filter((p) => p.provider !== target),
          { provider: target, providerPlaylistId: playlistId },
        ],
      }));
      say(`synced to ${label} → playlist ${playlistId}`);
    });
  }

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

      <ProviderPicker
        activeProvider={activeProvider}
        authorisedProviders={authorisedProviders}
        pendingProvider={pendingAuth?.provider ?? null}
        busy={busy}
        onChoose={chooseProvider}
        onContinue={continueAuthorise}
      />

      <section style={{ margin: "1rem 0" }}>
        <h2 style={{ marginBottom: 0 }}>{playlist.name}</h2>
          {playlist.description && <p>{playlist.description}</p>}
          <p style={{ color: "#666", fontSize: 13 }}>
            {playlist.tracks.length} tracks
          </p>
        <p style={{ color: "#666", fontSize: 13 }}>
          synced to:{" "}
          {playlist.providers
            .map((p) => `${MUSIC_PROVIDER_LABELS[p.provider]} (${p.providerPlaylistId})`)
            .join(", ") || "none"}
        </p>
        <div style={{ display: "flex", gap: 8 }}>
          <button
            onClick={sync}
            disabled={busy || !activeLabel || !playlist.tracks.length}
          >
            Sync to {activeLabel ?? "provider"}
          </button>
          <Link href="/sync-spike">All playlists</Link>
        </div>
      </section>

      <ol>
        {playlist.tracks.map((t) => (
          <li key={t.id} style={{ margin: "6px 0" }}>
            {t.track.artistName} — {t.track.name}{" "}
            <span style={{ color: "#666", fontSize: 12 }}>
              [{Object.keys(t.track.providerIds).join(", ")}]
            </span>{" "}
            <button onClick={() => removeTrack(t)} disabled={busy}>
              remove
            </button>
          </li>
        ))}
      </ol>

      <TrackSearch
        providerLabel={activeLabel}
        results={results}
        busy={busy}
        onSearch={(term) => void search(term)}
        onAdd={addTrack}
      />

      <h3>Log</h3>
      <pre
        style={{
          background: "#f5f5f4",
          padding: 12,
          borderRadius: 6,
          fontSize: 12,
          whiteSpace: "pre-wrap",
        }}
      >
        {log.join("\n")}
      </pre>
    </main>
  );
}
