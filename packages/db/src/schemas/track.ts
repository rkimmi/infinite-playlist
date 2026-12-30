import { jsonb, pgTable, text } from "drizzle-orm/pg-core";
import type { ProviderIds } from "../types";
import { id, timestamps } from "../columns";

export const track = pgTable("track", {
  id: id(),
  isrc: text("isrc").notNull().unique(),
  name: text("name").notNull(),
  artistName: text("artist_name").notNull(),
  albumName: text("album_name").notNull(),
  providerIds: jsonb("provider_ids").$type<ProviderIds>().default({}).notNull(),
  ...timestamps(),
});
