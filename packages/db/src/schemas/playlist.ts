import { pgTable, text } from "drizzle-orm/pg-core";
import { id, timestamps } from "../columns";

export const playlist = pgTable("playlist", {
  id: id(),
  name: text("name").notNull(),
  description: text("description").default("").notNull(),
  ...timestamps(),
});
