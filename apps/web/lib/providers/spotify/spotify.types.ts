import { z } from "zod";

// TODO replace with SDK types
const SpotifyTrackSchema = z.object({
  id: z.string(),
  name: z.string(),
  external_ids: z.object({ isrc: z.string() }),
  artists: z.array(z.object({ name: z.string() })).optional(),
  album: z.object({ name: z.string() }).optional(),
});
export type SpotifyTrack = z.infer<typeof SpotifyTrackSchema>;

/** GET /search */
export const SpotifySearchResponseSchema = z.object({
  tracks: z
    .object({
      items: z.array(SpotifyTrackSchema),
      total: z.number(),
      next: z.string().nullable(),
    })
    .optional(),
});

/** POST /me/playlists */
export const SpotifyPlaylistResponseSchema = z.object({ id: z.string().min(1) });
