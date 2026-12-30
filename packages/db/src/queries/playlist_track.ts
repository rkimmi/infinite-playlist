import { PLAYLIST_EDITOR_ROLES } from "@infinite-playlist/shared-types";
import { and, count, eq, gt, isNull, sql } from "drizzle-orm";

import { ConflictError, ForbiddenError, NotFoundError } from "../errors";
import { db } from "../index";
import { playlist, playlistTrack, playlistUser, track } from "../schemas";
import { playlistTrackSchema, type NewPlaylistTrack, type PlaylistTrack } from "../types";

type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/**
 * Locks the playlist until the transaction ends.
 * Throws `NotFoundError` if the user has no role on the playlist, or `ForbiddenError` if their role can't edit it.
 */
async function lockPlaylistForEdit(tx: Transaction, playlistId: string, userId: string) {
  const [membership] = await tx
    .select({ role: playlistUser.role })
    .from(playlist)
    .innerJoin(playlistUser, eq(playlistUser.playlistId, playlist.id))
    .where(and(eq(playlist.id, playlistId), eq(playlistUser.userId, userId)))
    .for("update", { of: playlist });

  if (!membership) throw new NotFoundError("Playlist not found");
  if (!PLAYLIST_EDITOR_ROLES.includes(membership.role)) {
    throw new ForbiddenError("Your role can't edit this playlist");
  }
}

/**
 * Adds a track to the end of a playlist.
 * Links to an existing `track` row with the same ISRC, or creates one if there is none.
 * Allows for safe retries:
 * - If this playlist track was already added, returns it unchanged.
 * - Throws `ConflictError` if the id is not unique.
 */
export async function addPlaylistTrack(
  playlistId: string,
  newPlaylistTrack: NewPlaylistTrack,
  userId: string,
): Promise<PlaylistTrack> {
  return db.transaction(async (tx) => {
    await lockPlaylistForEdit(tx, playlistId, userId);

    const [savedTrack] = await tx
      .insert(track)
      .values(newPlaylistTrack.track)
      .onConflictDoUpdate({
        target: track.isrc,
        // track table: Add new provider ids if missing.
        // `excluded` is the row that couldn't be inserted. `||` merges both sets of provider ids,
        // and the right side (already saved) wins if both have the same provider.
        set: { providerIds: sql`excluded.provider_ids || ${track.providerIds}` },
      })
      .returning();

    const [{ position }] = await tx
      .select({ position: count() })
      .from(playlistTrack)
      .where(and(eq(playlistTrack.playlistId, playlistId), isNull(playlistTrack.archivedAt)));

    await tx
      .insert(playlistTrack)
      .values({ id: newPlaylistTrack.id, playlistId, trackId: savedTrack.id, position })
      .onConflictDoNothing({ target: playlistTrack.id });

    const added = await tx.query.playlistTrack.findFirst({
      where: (table) =>
        and(
          eq(table.id, newPlaylistTrack.id),
          eq(table.playlistId, playlistId),
          isNull(table.archivedAt),
        ),
      with: { track: true },
    });
    if (!added) throw new ConflictError("Playlist track id already in use");
    return playlistTrackSchema.parse(added);
  });
}

/**
 * Archives a playlist track and moves the tracks after it up one position.
 * Does nothing if it is already archived.
 * Throws `NotFoundError` if it isn't in the playlist.
 */
export async function removePlaylistTrack(
  playlistId: string,
  playlistTrackId: string,
  userId: string,
): Promise<void> {
  await db.transaction(async (tx) => {
    await lockPlaylistForEdit(tx, playlistId, userId);

    const isInPlaylist = and(
      eq(playlistTrack.id, playlistTrackId),
      eq(playlistTrack.playlistId, playlistId),
    );
    const [existing] = await tx.select().from(playlistTrack).where(isInPlaylist);
    if (!existing) throw new NotFoundError("Track not found in playlist");
    if (existing.archivedAt) return;

    await tx.update(playlistTrack).set({ archivedAt: sql`now()` }).where(isInPlaylist);
    await tx
      .update(playlistTrack)
      .set({ position: sql`${playlistTrack.position} - 1` })
      .where(
        and(
          eq(playlistTrack.playlistId, playlistId),
          isNull(playlistTrack.archivedAt),
          gt(playlistTrack.position, existing.position),
        ),
      );
  });
}
