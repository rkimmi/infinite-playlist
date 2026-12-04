import { z } from "zod";

// TODO: infer types
export type MusicKitInstance = {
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

// TODO replace these schemas with Apple Music SDK types
const AppleTrackSchema = z.object({
  id: z.string(),
  attributes: z.object({
    name: z.string(),
    artistName: z.string(),
    isrc: z.string(),
    albumName: z.string().optional(),
  }),
});
export type AppleTrack = z.infer<typeof AppleTrackSchema>;

/** GET /v1/catalog/{storefront}/songs */
export const SongsResponseSchema = z.object({ data: z.array(AppleTrackSchema) });

/** GET /v1/catalog/{storefront}/search */
export const SearchResponseSchema = z.object({
  results: z.object({ songs: z.object({ data: z.array(AppleTrackSchema) }).optional() }),
});

/** POST /v1/me/library/playlists, GET /v1/me/storefront */
export const IdListResponseSchema = z.object({ data: z.array(z.object({ id: z.string() })) });

/** GET /api/apple/developer-token */
export type DeveloperTokenResponse = { token?: string; error?: string };

export type RequestOptions = {
  method?: "GET" | "POST";
  query?: Record<string, string>;
  body?: unknown;
  /** If true, sends the user's Music User Token, needed for /v1/me endpoints. */
  user?: boolean;
};
