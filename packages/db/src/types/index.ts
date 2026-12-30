import { MUSIC_PROVIDERS } from "@infinite-playlist/shared-types";
import { createSelectSchema } from "drizzle-zod";
import { z } from "zod";
import { playlist, playlistProvider, playlistTrack, track } from "../schemas";

export const providerIdsSchema = z.partialRecord(z.enum(MUSIC_PROVIDERS), z.string());
export type ProviderIds = z.infer<typeof providerIdsSchema>;

const timestamps = { createdAt: true, updatedAt: true } as const;

export const trackSchema = createSelectSchema(track, {
  providerIds: providerIdsSchema,
}).omit(timestamps);
export type Track = z.infer<typeof trackSchema>;

export const playlistTrackSchema = createSelectSchema(playlistTrack)
  .omit({ ...timestamps, archivedAt: true, trackId: true })
  .extend({ track: trackSchema });
export type PlaylistTrack = z.infer<typeof playlistTrackSchema>;

export const playlistProviderSchema = createSelectSchema(playlistProvider).pick({
  provider: true,
  providerPlaylistId: true,
});
export type PlaylistProvider = z.infer<typeof playlistProviderSchema>;

export const playlistSchema = createSelectSchema(playlist)
  .omit(timestamps)
  .extend({
    providers: z.array(playlistProviderSchema),
    tracks: z.array(playlistTrackSchema),
  });
export type Playlist = z.infer<typeof playlistSchema>;

/** Returns null if the value isn't a valid uuid. */
export function parseUuid(value: string): string | null {
  return z.uuid().safeParse(value).data ?? null;
}

export const newPlaylistSchema = createSelectSchema(playlist, {
  name: (name) => name.trim().min(1),
}).omit(timestamps);
export type NewPlaylist = z.infer<typeof newPlaylistSchema>;

export const newPlaylistTrackSchema = playlistTrackSchema.pick({ id: true }).extend({
  track: createSelectSchema(track, {
    isrc: (isrc) => isrc.min(1),
    providerIds: providerIdsSchema,
  }).omit({ ...timestamps, id: true }),
});
export type NewPlaylistTrack = z.infer<typeof newPlaylistTrackSchema>;
