import { and, eq, inArray, notInArray } from "drizzle-orm";
import { symmetricDecrypt, symmetricEncrypt } from "better-auth/crypto";

import { db } from "@infinite-playlist/db";

import { auth } from "./auth";
import { account, session, user } from "./auth-schema";
import { providerAuthorisation } from "./provider-auth-schema";

export const ACCOUNT_MERGE_TOKEN_TTL_MS = 10 * 60 * 1000;

type AccountMergeTokenData = { keepUserId: string; expiresAt: number };

/**
 * Creates an account merge token: the id of the user to keep when merging accounts, and an expiry,
 * encrypted with the auth secret.
 */
export async function encryptAccountMergeToken(keepUserId: string): Promise<string> {
  const { secretConfig } = await auth.$context;
  const data: AccountMergeTokenData = { keepUserId, expiresAt: Date.now() + ACCOUNT_MERGE_TOKEN_TTL_MS };
  return symmetricEncrypt({ key: secretConfig, data: JSON.stringify(data) });
}

/**
 * Decrypts a token made by `encryptAccountMergeToken` and returns the id of the user to keep.
 * Returns null if it has expired, or if it can't be decrypted because it was edited.
 */
export async function decryptAccountMergeToken(token: string): Promise<string | null> {
  const { secretConfig } = await auth.$context;
  try {
    const data = JSON.parse(
      await symmetricDecrypt({ key: secretConfig, data: token }),
    ) as AccountMergeTokenData;
    return data.expiresAt > Date.now() ? data.keepUserId : null;
  } catch {
    return null;
  }
}

/**
 * In one transaction, moves the removed user's logins, music provider authorisations and
 * sessions to the kept user, then deletes the removed user.
 * If both users have an email/password login, the kept user's is kept and the other is deleted.
 * If only the removed user has one, it moves, and the kept user takes its email.
 * If both have authorised the same music provider, the kept user's authorisation is kept.
 * Moving the sessions means whoever is signed in as the removed user is now signed in as the kept user.
 */
export async function mergeAccounts({
  keepUserId,
  removeUserId,
}: {
  keepUserId: string;
  removeUserId: string;
}) {
  if (keepUserId === removeUserId) throw new Error("Cannot merge an account into itself");

  await db.transaction(async (tx) => {
    const [removedUser] = await tx.select().from(user).where(eq(user.id, removeUserId)).limit(1);
    if (!removedUser) throw new Error("Account to merge no longer exists");

    const keptLogins = await tx
      .select({ providerId: account.providerId })
      .from(account)
      .where(eq(account.userId, keepUserId));
    const keptHasPassword = keptLogins.some((a) => a.providerId === "credential");

    const removedLogins = await tx
      .select({ id: account.id, providerId: account.providerId })
      .from(account)
      .where(eq(account.userId, removeUserId));

    const movedPassword = !keptHasPassword && removedLogins.some((a) => a.providerId === "credential");

    const socialLoginIds = removedLogins
      .filter((a) => a.providerId !== "credential")
      .map((a) => a.id);
    if (socialLoginIds.length) {
      await tx
        .update(account)
        .set({ userId: keepUserId })
        .where(inArray(account.id, socialLoginIds));
    }
    if (movedPassword) {
      // better-auth keys an email/password login by its user's id
      await tx
        .update(account)
        .set({ userId: keepUserId, accountId: keepUserId })
        .where(and(eq(account.userId, removeUserId), eq(account.providerId, "credential")));
    }

    const keptAuthorisations = await tx
      .select({ provider: providerAuthorisation.provider })
      .from(providerAuthorisation)
      .where(eq(providerAuthorisation.userId, keepUserId));
    await tx
      .update(providerAuthorisation)
      .set({ userId: keepUserId })
      .where(
        and(
          eq(providerAuthorisation.userId, removeUserId),
          notInArray(
            providerAuthorisation.provider,
            keptAuthorisations.map((a) => a.provider),
          ),
        ),
      );

    await tx.update(session).set({ userId: keepUserId }).where(eq(session.userId, removeUserId));

    // Cascades to anything left behind: the dropped password login and authorisations
    await tx.delete(user).where(eq(user.id, removeUserId));

    if (movedPassword) {
      // Email/password sign-in finds the user by email, so it follows the password login
      await tx
        .update(user)
        .set({ email: removedUser.email, emailVerified: removedUser.emailVerified })
        .where(eq(user.id, keepUserId));
    }
  });
}
