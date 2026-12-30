import type { Playlist, PlaylistTrack } from "@infinite-playlist/db/types";
import { IAudioProvider, TrackSearchResult, CreatePlaylistRequest } from "../audio-provider.interface";
import { fetchMusicAccessToken } from "../music-token";
import { chunk } from "@/lib/utils/chunk";
import { SpotifyPlaylistResponseSchema, SpotifySearchResponseSchema, SpotifyTrack } from "./spotify.types";

const API_URL = "https://api.spotify.com/v1";
const MAX_TRACKS_PER_ADD = 100;

export class Spotify implements IAudioProvider {
  playback(trackId: string): Promise<void> {
    throw new Error("Spotify playback not implemented.");
  }

  async searchTracks(query: string | null = null, isrc: string | null = null): Promise<TrackSearchResult[]> {
    if (!query && !isrc) {
      throw new Error("Need query or isrc for spotify lookup")
    }
    try {
      const token = await this.getToken();
      // TODO handle unauthorised
      if (!token) return [];
      const q = isrc ? `isrc:${isrc}` : query!;
      const response = await fetch(`${API_URL}/search?q=${encodeURIComponent(q)}&type=track`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });
      if (!response.ok) {
        console.error(await response.json().catch(() => response.statusText));
        return [];
      }
      const { tracks } = SpotifySearchResponseSchema.parse(await response.json());
      if (!tracks) return [];
      // TODO handle fetch + append remaining results
      const hasMoreResults = tracks.items.length < tracks.total;
      const nextUrl = hasMoreResults ? tracks.next : null;
      const songs = this.mapResults(tracks.items);
      console.log("next page results?: " + nextUrl);
      return songs;
    } catch (err) {
      console.error(err);
      return [];
    }
  }

  async createPlaylist(playlistReq: CreatePlaylistRequest): Promise<string> {
    const token = await this.getToken();

    const res = await fetch(`${API_URL}/me/playlists`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      // TODO type requests
      body: JSON.stringify({
        name: playlistReq.name,
        description: playlistReq.description,
      }),
    });

    if (!res.ok) {
      console.error(await res.json().catch(() => res.statusText));
      throw new Error(`Spotify: Failed to create playlist (${res.status})`);
    }

    const { id } = SpotifyPlaylistResponseSchema.parse(await res.json());

    await this.addTracks(id, playlistReq.trackIds);
    return id;
  }

  async updatePlaylist(id: string, playlist: Playlist): Promise<string> {
    // TODO handle removed tracks, update order
    console.error("update playlist not yet implemented");
    return "test";
  }

  async matchTracks(tracks: PlaylistTrack[]): Promise<{ tracks: PlaylistTrack[], missingTracks: PlaylistTrack[] }> {
    const matched: PlaylistTrack[] = [];
    const missingTracks: PlaylistTrack[] = [];

    for (const t of tracks) {
      // searchTracks catches its own errors and returns [] on failure
      const spotifyTracks = await this.searchTracks(null, t.track.isrc);
      if (!spotifyTracks.length) {
        missingTracks.push(t);
        continue;
      }

      if (spotifyTracks.length > 1) {
        // TODO fix: Match on album name
        console.warn(`multiple tracks matched isrc: ${t.track.isrc} for Spotify lookup, selecting first result`);
      }

      matched.push({
        ...t,
        track: {
          ...t.track,
          providerIds: {
            ...t.track.providerIds,
            spotify: spotifyTracks[0].id,
          },
        },
      });
    }

    return { tracks: matched, missingTracks };
  }

  public async addTracks(playlistId: string, trackIds: string[]): Promise<void> {
    const token = await this.getToken();

    for (const ids of chunk(trackIds, MAX_TRACKS_PER_ADD)) {
      const res = await fetch(`${API_URL}/playlists/${playlistId}/items`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ uris: ids.map((id) => `spotify:track:${id}`) }),
        // TODO handle position for new tracks
      });

      if (!res.ok) {
        console.error(await res.json().catch(() => res.statusText));
        throw new Error("Spotify: Failed to add tracks to playlist");
      }
    }
  }

  private getToken = () => fetchMusicAccessToken("spotify");

  private mapResults(tracks: SpotifyTrack[]): TrackSearchResult[] {
    console.log(tracks)
    return tracks.map((track) => ({
      id: track.id,
      isrc: track.external_ids.isrc,
      provider: "spotify",
      attributes: {
        name: track.name,
        artistName: track?.artists?.[0]?.name ?? "",
        albumName: track?.album?.name,
      },
    }));
  }
}
