import type { MusicProvider } from "@infinite-playlist/shared-types";
import type { Playlist, PlaylistTrack } from "@infinite-playlist/db/types";
import { AudioProviderFactory, CreatePlaylistRequest } from "@/lib/providers";

export type SyncResult = {
  playlistId: string;
  tracks: PlaylistTrack[];
  missingTracks: PlaylistTrack[];
};

export class PlaylistSyncService {
  async syncPlaylist(playlist: Playlist, provider: MusicProvider): Promise<SyncResult> {
    return !playlist.providers.some(p => p.provider === provider)
      ? await this.createPlaylist(playlist, provider)
      : await this.updatePlaylist(playlist, provider)
  }

  private async createPlaylist(playlist: Playlist, provider: MusicProvider): Promise<SyncResult> {
    const providerService = this.getProvider(provider)
    const tracksWithProviderId = playlist.tracks.filter(t => t.track.providerIds[provider]);
    const tracksWithoutProviderId = playlist.tracks.filter(t => !t.track.providerIds[provider]);

    // TODO update db tracks
    const { tracks: matchedTracks, missingTracks } = tracksWithoutProviderId.length
      ? await providerService.matchTracks(tracksWithoutProviderId)
      : { tracks: [], missingTracks: [] }

    const syncableTracks = [...tracksWithProviderId, ...matchedTracks].sort((a, b) => a.position - b.position);

    const req: CreatePlaylistRequest = {
      name: playlist.name,
      description: playlist.description,
      trackIds: syncableTracks.map(t => t.track.providerIds[provider]!),
    };

    const playlistId = await providerService.createPlaylist(req);

    const tracks = [...syncableTracks, ...missingTracks].sort((a, b) => a.position - b.position);

    return { playlistId, tracks, missingTracks };
  }

  private async updatePlaylist(playlist: Playlist, provider: MusicProvider): Promise<SyncResult> {
    throw new Error("Update playlist method not implemented");
  }

  private getProvider(provider: MusicProvider) {
    return AudioProviderFactory.get(provider);
  }
}
