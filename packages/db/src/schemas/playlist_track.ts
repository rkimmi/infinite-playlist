import { index, integer, pgTable, uuid } from "drizzle-orm/pg-core";
import { id, timestamps, timestamptz } from "../columns";
import { playlist } from "./playlist";
import { track } from "./track";

export const playlistTrack = pgTable(
  "playlist_track",
  {
    id: id(),
    playlistId: uuid("playlist_id")
      .notNull()
      .references(() => playlist.id, { onDelete: "cascade" }),
    trackId: uuid("track_id")
      .notNull()
      .references(() => track.id, { onDelete: "restrict" }),
    position: integer("position").notNull(),
    ...timestamps(),
    /** Null unless archived. */
    archivedAt: timestamptz("archived_at"),
  },
  (table) => [
    index("playlist_track_playlist_position_idx").on(table.playlistId, table.position),
    index("playlist_track_track_idx").on(table.trackId),
  ],
);
