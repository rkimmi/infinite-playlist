import { PLAYLIST_ROLES } from "@infinite-playlist/shared-types";
import { sql } from "drizzle-orm";
import { check, index, pgTable, primaryKey, text, uuid } from "drizzle-orm/pg-core";
import { user } from "../../../auth/auth-schema";
import { timestamps } from "../columns";
import { playlist } from "./playlist";

export const playlistUser = pgTable(
  "playlist_user",
  {
    playlistId: uuid("playlist_id")
      .notNull()
      .references(() => playlist.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: text("role", { enum: PLAYLIST_ROLES }).notNull(),
    ...timestamps(),
  },
  (table) => [
    primaryKey({ columns: [table.playlistId, table.userId] }),
    index("playlist_user_user_idx").on(table.userId),
    check(
      "playlist_user_role_check",
      sql`${table.role} in (${sql.raw(PLAYLIST_ROLES.map((role) => `'${role}'`).join(", "))})`,
    ),
  ],
);
