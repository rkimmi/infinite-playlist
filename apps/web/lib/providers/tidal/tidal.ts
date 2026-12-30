import { z } from "zod";
import type { Playlist, PlaylistTrack } from "@infinite-playlist/db/types";
import { CreatePlaylistRequest, IAudioProvider, TrackSearchResult } from "../audio-provider.interface";
import { fetchMusicAccessToken } from "../music-token";
import { chunk } from "@/lib/utils/chunk";
import {
  EnrichedTidalTrack,
  TidalAlbumSchema,
  TidalArtistSchema,
  TidalIdListResponseSchema,
  TidalIdResponseSchema,
  TidalTrack,
  TidalTrackSchema,
} from "./tidal.types";

const API_URL = "https://openapi.tidal.com/v2/";
const MAX_TRACKS_PER_ADD = 20;
const MAX_FILTER_VALUES = 20;

export class Tidal implements IAudioProvider {
  playback(trackId: string): Promise<void> {
    throw new Error("Tidal playback not yet implemented.");
  }

  async searchTracks(query: string | null, isrc: string | null): Promise<TrackSearchResult[]> {
    if (!query && !isrc) {
      throw new Error("Need query or isrc for tidal lookup")
    }
    const token = await this.getToken();
    if (!token) return [];

    // ISRC lookup: single call, /tracks supports filter[isrc] directly
    if (isrc) {
      return this.getTracks("filter[isrc]", [isrc]);
    }

    // Free-text search, first call: get the search results resource
    const params = new URLSearchParams({
      "filter[query]": query!,
      explicitFilter: "INCLUDE",
      includeMedia: "songs",
    });

    const response = await fetch(`${API_URL}searchResults?${params}`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
    });

    // TODO handle transient errors + retries
    if (!response.ok) {
      // TODO custom error, no resource
      throw new Error("Tidal: Cannot find search results resource");
    }

    const { data: searchResults } = TidalIdListResponseSchema.parse(await response.json());

    if (!searchResults?.[0]) return [];

    // Second call, get song resources ids
    const resourceId = searchResults[0].id;

    const trackLookupRes = await fetch(
      `${API_URL}searchResults/${resourceId}/relationships/tracks`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      },
    );

    if (!trackLookupRes.ok) {
      // TODO custom error, no resource
      throw new Error("Tidal: Cannot find search result tracks");
    }

    const { data: tracks } = TidalIdListResponseSchema.parse(await trackLookupRes.json());
    const trackIds = (tracks ?? []).map((track) => track.id);

    // Third call, get song as resources
    return this.getTracks("filter[id]", trackIds);
  }

  // Fetch track resources by id or isrc, then enrich with artist + album names
  private async getTracks(filter: "filter[id]" | "filter[isrc]", values: string[]): Promise<TrackSearchResult[]> {
    if (!values.length) return [];

    const tracksInfo = await this.fetchByFilter("tracks", filter, values, TidalTrackSchema, ["albums", "artists"]);

    if (!tracksInfo.length) return [];

    // Song title, id and isrc set only, album and artist info fetched below
    const enrichedTracks = await this.enrichSongMetadata(tracksInfo);
    return this.mapResults(enrichedTracks);
  }

  async createPlaylist(playlist: CreatePlaylistRequest): Promise<string> {
    const token = await this.getToken();

    const response = await fetch(`${API_URL}playlists`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        // TODO use mixtaped internal uuid for idempotency
        // Reused for safe-retry for mutation requests
        "Idempotency-Key": crypto.randomUUID(),
      },
      body: JSON.stringify({
        data: {
          attributes: {
            name: playlist.name,
            description: playlist.description,
          },
          type: "playlists",
        },
      }),
    });

    if (!response.ok) {
      throw new Error(`Tidal: Failed to create playlist (${response.status})`);
    }

    const { data } = TidalIdResponseSchema.parse(await response.json());

    await this.addTracks(data.id, playlist.trackIds);
    return data.id;
  }

  async updatePlaylist(id: string, playlist: Playlist): Promise<string> {
    // TODO hande, add, remove and reorder tracks
    console.log("update playlist not yet implemented");
    return "test";
  }

  async matchTracks(tracks: PlaylistTrack[]): Promise<{ tracks: PlaylistTrack[], missingTracks: PlaylistTrack[] }> {
    const matched: PlaylistTrack[] = [];
    const missingTracks: PlaylistTrack[] = [];

    for (const t of tracks) {
      let tidalTracks: TrackSearchResult[] = [];
      try {
        tidalTracks = await this.searchTracks(null, t.track.isrc);
      } catch (err) {
        console.error(`Tidal lookup failed for isrc: ${t.track.isrc}`, err);
      }

      if (!tidalTracks.length) {
        missingTracks.push(t);
        continue;
      }

      if (tidalTracks.length > 1) {
        // TODO fix: Match on album name
        console.warn(`multiple tracks matched isrc: ${t.track.isrc} for tidalTracks lookup, selecting first result`);
      }

      matched.push({
        ...t,
        track: {
          ...t.track,
          providerIds: {
            ...t.track.providerIds,
            tidal: tidalTracks[0].id,
          },
        },
      });
    }

    return { tracks: matched, missingTracks };
  }

  async addTracks(playlistId: string, trackIds: string[]): Promise<void> {
    const token = await this.getToken();

    for (const ids of chunk(trackIds, MAX_TRACKS_PER_ADD)) {
      const res = await fetch(`${API_URL}playlists/${playlistId}/relationships/items`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          data: ids.map((id) => ({ id, type: "tracks", meta: { addedAt: new Date() } })),
          // TODO handle positions for newly added tracks
        }),
      });

      if (!res.ok) {
        throw new Error(`Tidal: Failed to add tracks to playlist (${res.status})`);
      }
    }
  }

  private async enrichSongMetadata(tracksInfo: TidalTrack[]): Promise<EnrichedTidalTrack[]> {
    const artistIds = this.getRelationshipIds(tracksInfo, "artists");
    const albumIds = this.getRelationshipIds(tracksInfo, "albums");

    try {
      const getArtistsTask = this.getArtists(artistIds);
      const getAlbumsTask = this.getAlbums(albumIds);

      const [artists, albums] = await Promise.all([getArtistsTask, getAlbumsTask]);
      return tracksInfo.map((track) => ({
        ...track,
        relationships: this.enrichRelationships(
          track.relationships,
          artists,
          albums,
        ),
      }));
    } catch (error) {
      console.error("Error fetching artist or album info for tidal tracks");
      throw error;
    }
  }

  private getRelationshipIds(
    tracks: TidalTrack[],
    relationship: "albums" | "artists",
  ): string[] {
    return this.dedupeIds(
      tracks.flatMap(
        (track) =>
          track.relationships?.[relationship]?.data.map((item) => item.id) ?? [],
      ),
    );
  }

  private enrichRelationships(
    relationships: TidalTrack["relationships"],
    artists: Record<string, string>,
    albums: Record<string, string>,
  ): EnrichedTidalTrack["relationships"] {
    return {
      ...relationships,
      albums: {
        ...relationships?.albums,
        data: (relationships?.albums?.data ?? []).map((album) => ({
          ...album,
          name: albums[album.id],
        })),
      },
      artists: {
        ...relationships?.artists,
        data: (relationships?.artists?.data ?? []).map((artist) => ({
          ...artist,
          name: artists[artist.id],
        })),
      },
    };
  }

  private mapResults(tracks: EnrichedTidalTrack[]): TrackSearchResult[] {
    return tracks.map((track) => {
      const {
        relationships: {
          artists,
          albums,
        },
      } = track;

      console.log('artists data');
      console.log(artists?.data);
      const artistsData = artists?.data;
      const albumData = albums?.data;

      return {
        id: track.id,
        isrc: track.attributes.isrc,
        provider: "tidal",
        attributes: {
          name: track.attributes.title,
          // TODO clean up first pick
          artistName: artistsData?.[0]?.name ?? "",
          albumName: albumData?.[0]?.name ?? "",
        },
      };
    });
  };

  private async getAlbums (albumIds: string[]): Promise<Record<string, string>> {
    if (!albumIds.length) {
      console.warn("no album resources to fetch");
      return {};
    }

    const albums = await this.fetchByFilter("albums", "filter[id]", albumIds, TidalAlbumSchema);
    // TODO use SDK + type results
    return Object.fromEntries(
      albums.map((album) => [
        album.id,
        album.attributes?.title ?? "",
      ]),
    );
  };

  private async getArtists(artistIds: string[]): Promise<Record<string, string>> {
    if (!artistIds.length) {
      console.warn("no artist resources to fetch");
      return {};
    }

    const artists = await this.fetchByFilter("artists", "filter[id]", artistIds, TidalArtistSchema);
    console.log(artists);
    // TODO use SDK + type results
    return Object.fromEntries(
      artists.map((artist) => [
        artist.id,
        artist.attributes?.name ?? "",
      ]),
    );
  };

  private getToken = () => fetchMusicAccessToken("tidal");

  // Tidal caps array filters at MAX_FILTER_VALUES, so longer lists are fetched in chunks and merged
  private async fetchByFilter<T extends z.ZodType>(
    resource: string,
    filter: string,
    values: string[],
    schema: T,
    include: string[] = [],
  ): Promise<z.infer<T>[]> {
    const token = await this.getToken();
    const results: z.infer<T>[] = [];

    for (const valueChunk of chunk(values, MAX_FILTER_VALUES)) {
      const params = this.arrayParams(filter, valueChunk);
      include.forEach((relationship) => params.append("include", relationship));

      const res = await fetch(`${API_URL}${resource}?${params}`, {
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
      });

      if (!res.ok) {
        throw new Error(`Tidal: Failed to get ${resource} by ${filter} (${res.status})`);
      }

      const { data } = z.object({ data: z.array(schema).optional() }).parse(await res.json());
      results.push(...(data ?? []));
    }

    return results;
  }

  // TIDAL's spec doesn't declare style/explode for array filters, so per the
  // OpenAPI default (form, explode=true) send repeated keys: filter[id]=a&filter[id]=b
  private arrayParams(key: string, values: string[]): URLSearchParams {
    const params = new URLSearchParams();
    values.forEach((v) => params.append(key, v));
    return params;
  }

  private dedupeIds(ids: string[]): string[] {
    const unique = new Set(ids);
    return Array.from(unique);
  };
}
