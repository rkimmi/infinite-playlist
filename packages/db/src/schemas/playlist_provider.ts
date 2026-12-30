import { MUSIC_PROVIDERS } from "@infinite-playlist/shared-types";
import { sql } from "drizzle-orm";
import { check, index, pgTable, primaryKey, text, uuid } from "drizzle-orm/pg-core";
import { user } from "../../../auth/auth-schema";
import { timestamps, timestamptz } from "../columns";
import { playlist } from "./playlist";

/** A playlist within a host music provider. */
export const playlistProvider = pgTable(
  "playlist_provider",
  {
    playlistId: uuid("playlist_id")
      .notNull()
      .references(() => playlist.id, { onDelete: "cascade" }),
    provider: text("provider", { enum: MUSIC_PROVIDERS }).notNull(),
    /** The host: the copy is in their provider account, and syncing uses their token. */
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    providerPlaylistId: text("provider_playlist_id").notNull(),
    lastSyncedAt: timestamptz("last_synced_at"),
    ...timestamps(),
  },
  (table) => [
    primaryKey({ columns: [table.playlistId, table.provider] }),
    index("playlist_provider_user_idx").on(table.userId),
    check(
      "playlist_provider_provider_check",
      sql`${table.provider} in (${sql.raw(MUSIC_PROVIDERS.map((provider) => `'${provider}'`).join(", "))})`,
    ),
  ],
);
