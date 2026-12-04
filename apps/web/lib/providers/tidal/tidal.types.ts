import { z } from "zod";

// TODO replace with SDK types
const TidalIdSchema = z.object({ id: z.string().min(1) });

/** GET /searchResults, GET /searchResults/{id}/relationships/tracks */
export const TidalIdListResponseSchema = z.object({ data: z.array(TidalIdSchema).optional() });

/** POST /playlists */
export const TidalIdResponseSchema = z.object({ data: TidalIdSchema });

const TidalRelationshipSchema = z.object({ data: z.array(z.object({ id: z.string() })) });

/** GET /tracks */
export const TidalTrackSchema = z.object({
  id: z.string(),
  attributes: z.object({ title: z.string(), isrc: z.string() }),
  relationships: z.object({
    artists: TidalRelationshipSchema.optional(),
    albums: TidalRelationshipSchema.optional(),
  }),
});
export type TidalTrack = z.infer<typeof TidalTrackSchema>;

/** GET /albums */
export const TidalAlbumSchema = z.object({
  id: z.string(),
  attributes: z.object({ title: z.string().optional() }).optional(),
});

/** GET /artists */
export const TidalArtistSchema = z.object({
  id: z.string(),
  attributes: z.object({ name: z.string().optional() }).optional(),
});

type NamedRelationship = { data: { id: string; name: string }[] };

// A track with artist and album names filled in from their own resources
export type EnrichedTidalTrack = Omit<TidalTrack, "relationships"> & {
  relationships: { artists?: NamedRelationship; albums?: NamedRelationship };
};
