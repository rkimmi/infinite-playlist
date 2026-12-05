import {
  encryptAccountMergeToken,
  mergeAccounts,
  ACCOUNT_MERGE_TOKEN_TTL_MS,
  decryptAccountMergeToken,
} from "@infinite-playlist/auth";

import { withSession } from "@/lib/api/with-session";
import { ACCOUNT_MERGE_FAILED } from "@/lib/account/errors";
import {
  clearAccountMergeCookie,
  readAccountMergeCookie,
  setAccountMergeCookie,
} from "@/lib/account/account-merge-cookie";

/** Starts a merge: saves the signed-in user as the one to keep, in an encrypted cookie. */
export const POST = withSession(async (_request, session) => {
  await setAccountMergeCookie(await encryptAccountMergeToken(session.user.id));
  return new Response(null, { status: 204 });
});

/**
 * Completes a merge: merges the signed-in user into the user saved by POST, then redirects to `returnTo`,
 * adding `error=account_merge_failed` if the cookie is missing or expired, the sign-in is over 10 minutes old,
 * or the merge fails.
 */
export const GET = withSession(async (request, session) => {
  const url = new URL(request.url);
  const returnTo = toLocalPath(url.searchParams.get("returnTo"));
  const back = (failed: boolean) => {
    const target = failed ? `${returnTo}?error=${ACCOUNT_MERGE_FAILED}` : returnTo;
    return new Response(null, { status: 303, headers: { Location: target } });
  };

  const token = await readAccountMergeCookie();
  const keepUserId = token ? await decryptAccountMergeToken(token) : null;
  if (!keepUserId) return back(true);

  // The sign-in must have happened during this merge, not be an older session
  if (Date.now() - new Date(session.session.createdAt).getTime() > ACCOUNT_MERGE_TOKEN_TTL_MS) {
    return back(true);
  }

  try {
    await mergeAccounts({ keepUserId, removeUserId: session.user.id });
  } catch (err) {
    console.error("merging accounts failed", err);
    return back(true);
  }

  await clearAccountMergeCookie();
  return back(false);
});

// Only redirect within the app
function toLocalPath(path: string | null): string {
  return path?.startsWith("/") && !path.startsWith("//") ? path : "/";
}
