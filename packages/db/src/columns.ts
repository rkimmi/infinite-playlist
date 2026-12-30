import { timestamp, uuid } from "drizzle-orm/pg-core";

export const id = () =>
  uuid("id")
    .primaryKey()
    .$defaultFn(() => crypto.randomUUID());

export const timestamptz = (name: string) => timestamp(name, { withTimezone: true });

/**
 * Both default to the current time on insert.
 * On update, `updated_at` is set by a db trigger: `<table>_set_updated_at`, which calls db function "set_updated_at"().
 * See bottom of migration ../0003_add_playlists.sql for setting this on a new table's updated_at column.
 */
export const timestamps = () => ({
  createdAt: timestamptz("created_at").defaultNow().notNull(),
  updatedAt: timestamptz("updated_at").defaultNow().notNull(),
});
