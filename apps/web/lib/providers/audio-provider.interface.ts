import type { MusicProvider } from "@infinite-playlist/shared-types";
import type { Playlist, PlaylistTrack } from "@infinite-playlist/db/types";

export type TrackSearchResult = {
  id: string;
  isrc: string;
  provider: MusicProvider;
  attributes: { name: string; artistName?: string; albumName?: string };
}

export type CreatePlaylistRequest = {
  name: string;
  description: string;
  trackIds: string[];
}

export type UpdatePlaylistRequest = {
  name: string;
  id: string;
  trackUris: string[];
}

export interface IAudioProvider {
  searchTracks(query: string | null, isrc: string | null): Promise<TrackSearchResult[]>;
  /** Creates the playlist with every track in `trackIds`, returning its provider playlist id */
  createPlaylist(playlist: CreatePlaylistRequest): Promise<string>;
  matchTracks(tracks: PlaylistTrack[]): Promise<{ tracks: PlaylistTrack[], missingTracks: PlaylistTrack[] }>;
  updatePlaylist(id: string, playlist: Playlist): Promise<string | null>;
  addTracks(playlistId: string, trackIds: string[]): Promise<void>;
  playback(trackId: string): Promise<void>;
}
