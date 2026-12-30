import { and, desc, eq, getTableColumns, inArray, isNull } from "drizzle-orm";

import { ConflictError } from "../errors";
import { db } from "../index";
import { playlist, playlistUser } from "../schemas";
import { playlistSchema, type NewPlaylist, type Playlist } from "../types";

/**
 * Creates a playlist owned by the userId.
 * Allows for safe retries: If the user already owns a playlist with this id, it is returned unchanged.
 * Throws `ConflictError` if the id is used by a playlist they don't own.
 */
export async function createPlaylist(newPlaylist: NewPlaylist, userId: string) {
  return db.transaction(async (tx) => {
    const [created] = await tx
      .insert(playlist)
      .values(newPlaylist)
      .onConflictDoNothing({ target: playlist.id })
      .returning();

    if (created) {
      await tx.insert(playlistUser).values({ playlistId: created.id, userId, role: "owner" });
      return created;
    }

    const [existing] = await tx
      .select(getTableColumns(playlist))
      .from(playlist)
      .innerJoin(playlistUser, eq(playlistUser.playlistId, playlist.id))
      .where(
        and(
          eq(playlist.id, newPlaylist.id),
          eq(playlistUser.userId, userId),
          eq(playlistUser.role, "owner"),
        ),
      );
    if (!existing) throw new ConflictError("Playlist id already in use");
    return existing;
  });
}

export async function listPlaylists(userId: string): Promise<Pick<Playlist, "id" | "name">[]> {
  return db
    .select({ id: playlist.id, name: playlist.name })
    .from(playlist)
    .innerJoin(playlistUser, eq(playlistUser.playlistId, playlist.id))
    .where(eq(playlistUser.userId, userId))
    .orderBy(desc(playlist.createdAt));
}

export async function getPlaylist(playlistId: string, userId: string): Promise<Playlist | null> {
  const userPlaylistIds = db
    .select({ id: playlistUser.playlistId })
    .from(playlistUser)
    .where(eq(playlistUser.userId, userId));

  const row = await db.query.playlist.findFirst({
    where: (table) => and(eq(table.id, playlistId), inArray(table.id, userPlaylistIds)),
    with: {
      providers: true,
      tracks: {
        where: (table) => isNull(table.archivedAt),
        orderBy: (table, { asc }) => asc(table.position),
        with: { track: true },
      },
    },
  });
  return row ? playlistSchema.parse(row) : null;
}
