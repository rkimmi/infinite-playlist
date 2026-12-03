import { Playlist, PlaylistTrack } from "../../types/playlist.types";
import { IAudioProvider, TrackSearchResult, CreatePlaylistRequest } from "./audio-provider.interface";
import { fetchMusicAccessToken } from "./music-token";

// TODO: infer types
type MusicKitInstance = {
  authorize(): Promise<string>;
  setQueue(options: { song: string; startPlaying?: boolean }): Promise<unknown>;
};

type MusicKitGlobal = {
  configure(config: { developerToken: string; app: { name: string; build: string } }): Promise<MusicKitInstance>;
  getInstance(): MusicKitInstance;
};

declare global {
  interface Window {
    MusicKit?: MusicKitGlobal;
  }
}

const MUSICKIT_SRC = "https://js-cdn.music.apple.com/musickit/v3/musickit.js";

type AppleTrack = {
  id: string;
  attributes: { name: string; artistName: string; isrc: string, albumName?: string };
}

/** GET /v1/catalog/{storefront}/songs */
type SongsResponse = { data: AppleTrack[] };

/** GET /v1/catalog/{storefront}/search */
type SearchResponse = { results: { songs?: { data: AppleTrack[] } } };

/** POST /v1/me/library/playlists */
type CreatePlaylistResponse = { data: { id: string }[] };

/** GET /v1/me/storefront */
type StorefrontResponse = { data: { id: string }[] };

/** GET /api/apple/developer-token */
type DeveloperTokenResponse = { token?: string; error?: string };

const API_URL = "https://api.music.apple.com";
const DEFAULT_STOREFRONT = "us";

type RequestOptions = {
  method?: "GET" | "POST";
  query?: Record<string, string>;
  body?: unknown;
  /** If true, sends the user's Music User Token, needed for /v1/me endpoints. */
  user?: boolean;
};

export class AppleMusic implements IAudioProvider {
  private musicKit: Promise<MusicKitInstance> | null = null;
  private developerToken: Promise<string> | null = null;
  private storefront: Promise<string> | null = null;

  async load(): Promise<void> {
    await this.getMusicKit();
  }

  /**
   * Opens Apple's authorisation popup and returns the Music User Token.
   * Note: Mustc be called from a click, otherwise browsers block the popup.
   */
  async authorize(): Promise<string> {
    const music = await this.getMusicKit();
    return await music.authorize();
  }

  async playback(trackId: string): Promise<void> {
    const music = await this.getMusicKit();
    await music.setQueue({ song: trackId, startPlaying: true });
  }

  async searchTracks(query: string | null = null, isrc: string | null = null): Promise<TrackSearchResult[]> {
    if (!query && !isrc) {
      throw new Error("Need query or isrc for apple music lookup");
    }
    const storefront = await this.getStorefront();

    if (isrc) {
      // ISRC lookup goes through the songs endpoint, not search
      const data = await this.request<SongsResponse>(`/v1/catalog/${storefront}/songs`, {
        query: { "filter[isrc]": isrc },
      });
      return this.mapSearchResults(data.data ?? []);
    }

    const data = await this.request<SearchResponse>(`/v1/catalog/${storefront}/search`, {
      query: { term: query!, types: "songs", limit: "10" },
    });
    return this.mapSearchResults(data.results?.songs?.data ?? []);
  }

  async createPlaylist(playlist: CreatePlaylistRequest): Promise<string> {
    const data = await this.request<CreatePlaylistResponse>("/v1/me/library/playlists", {
      method: "POST",
      user: true,
      body: {
        attributes: {
          name: playlist.name,
          description: playlist.description,
        },
        relationships: {
          tracks: { data: playlist.trackIds.map((id) => ({ id, type: "songs" })) },
        },
      },
    });
    const id = data.data?.[0]?.id;
    if (!id) {
      throw new Error("Apple Music create playlist response had no playlist id");
    }
    return id;
  }

  public async updatePlaylist(_id: string, _playlist: Playlist): Promise<string> {
    console.log("update playlist not yet implemented");
    return Promise.resolve("test");
  }

  async matchTracks(tracks: PlaylistTrack[]): Promise<{ tracks: PlaylistTrack[], missingTracks: PlaylistTrack[] }> {
    const matched: PlaylistTrack[] = [];
    const missingTracks: PlaylistTrack[] = [];

    for (const t of tracks) {
      let appleTracks: TrackSearchResult[] = [];
      try {
        appleTracks = await this.searchTracks(null, t.track.isrc);
      } catch (err) {
        console.error(`Apple Music lookup failed for isrc: ${t.track.isrc}`, err);
      }

      if (!appleTracks.length) {
        missingTracks.push(t);
        continue;
      }

      if (appleTracks.length > 1) {
        // TODO fix: Match on album name
        console.warn(`multiple tracks matched isrc: ${t.track.isrc} for Apple Music lookup, selecting first result`);
      }

      matched.push({
        ...t,
        track: {
          ...t.track,
          providerIds: {
            ...t.track.providerIds,
            apple_music: appleTracks[0].id,
          },
        },
      });
    }

    return { tracks: matched, missingTracks };
  }

  async addTracks(playlistId: string, trackIds: string[]): Promise<void> {
    // Responds 204 with no content
    await this.send(`/v1/me/library/playlists/${playlistId}/tracks`, {
      method: "POST",
      user: true,
      body: { data: trackIds.map((id) => ({ id, type: "songs" })) },
    });
  }

  private async request<T>(path: string, options: RequestOptions = {}): Promise<T> {
    const res = await this.send(path, options);
    return (await res.json()) as T;
  }

  private async send(path: string, options: RequestOptions = {}): Promise<Response> {
    const { method = "GET", query, body, user = false } = options;
    const url = new URL(path, API_URL);
    if (query) url.search = new URLSearchParams(query).toString();

    const headers: Record<string, string> = {
      Authorization: `Bearer ${await this.getDeveloperToken()}`,
    };
    if (user) headers["Music-User-Token"] = await fetchMusicAccessToken("apple_music");
    if (body) headers["Content-Type"] = "application/json";

    const res = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) {
      throw new Error(`Apple Music ${method} ${path} failed (${res.status})`);
    }
    return res;
  }

  private getDeveloperToken(): Promise<string> {
    this.developerToken ??= (async () => {
      const res = await fetch("/api/apple/developer-token");
      const { token, error } = (await res.json().catch(() => ({}))) as DeveloperTokenResponse;
      if (!res.ok || !token) {
        throw new Error(error ?? "Failed to fetch apple developer token");
      }
      return token;
    })();
    this.developerToken.catch(() => (this.developerToken = null));
    return this.developerToken;
  }

  /** The user's storefront, or the default when Apple Music isn't authorised. */
  private getStorefront(): Promise<string> {
    this.storefront ??= this.request<StorefrontResponse>("/v1/me/storefront", { user: true })
      .then((data) => data.data?.[0]?.id ?? DEFAULT_STOREFRONT)
      .catch(() => {
        // Not cached, so the user's storefront is used once they authorise
        this.storefront = null;
        return DEFAULT_STOREFRONT;
      });
    return this.storefront;
  }

  // Load MusicKit JS, then configure it with the developer token.
  // Needed for authorisation and playback.
  private getMusicKit(): Promise<MusicKitInstance> {
    this.musicKit ??= (async () => {
      const developerToken = await this.getDeveloperToken();

      const musicKitScript = document.querySelector(`script[src="${MUSICKIT_SRC}"]`);
      if (!musicKitScript) {
        await new Promise<void>((resolve, reject) => {
          const s = document.createElement("script");
          s.src = MUSICKIT_SRC;
          s.async = true;
          s.onload = () => resolve();
          s.onerror = () => reject(new Error("Failed to load MusicKit script"));
          document.head.appendChild(s);
        });
      // Expect window.MusicKit to exist once script has loaded
      } else if (!window.MusicKit) {
        await new Promise<void>((resolve, reject) => {
          musicKitScript.addEventListener("load", () => resolve());
          musicKitScript.addEventListener("error", () => reject(new Error("Existing MusicKit script failed")));

          // Reject if load takes more than 10 seconds
          setTimeout(() => reject(new Error("MusicKit load timed out")), 10000);
        });
      }

      const musicKit = window.MusicKit;
      if (!musicKit) {
        throw new Error("MusicKit script loaded but window.MusicKit is missing");
      }
      await musicKit.configure({
        developerToken,
        app: { name: "Infinite Playlist", build: "0.0.0" },
      });
      return musicKit.getInstance();
    })();
    this.musicKit.catch(() => (this.musicKit = null));
    return this.musicKit;
  }

  private mapSearchResults(tracks: AppleTrack[]): TrackSearchResult[] {
    return tracks.map((track) => ({
      id: track.id,
      // TODO check this
      isrc: track.attributes.isrc,
      provider: "apple_music",
      attributes: {
        name: track.attributes.name,
        artistName: track.attributes.artistName ?? "",
        albumName: track.attributes.albumName,
      },
    }));
  }
}
