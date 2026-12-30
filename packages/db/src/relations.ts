import { relations } from "drizzle-orm";
import { playlistProvider } from "./schemas/playlist_provider";
import { playlistTrack } from "./schemas/playlist_track";
import { playlist } from "./schemas/playlist";
import { track } from "./schemas/track";

// Used to support relational db queries `with`. Actual foreign keys live in ./schemas.

export const playlistRelations = relations(playlist, ({ many }) => ({
  tracks: many(playlistTrack),
  providers: many(playlistProvider),
}));

export const playlistProviderRelations = relations(playlistProvider, ({ one }) => ({
  playlist: one(playlist, {
    fields: [playlistProvider.playlistId],
    references: [playlist.id],
  }),
}));

export const playlistTrackRelations = relations(playlistTrack, ({ one }) => ({
  playlist: one(playlist, {
    fields: [playlistTrack.playlistId],
    references: [playlist.id],
  }),
  track: one(track, {
    fields: [playlistTrack.trackId],
    references: [track.id],
  }),
}));
