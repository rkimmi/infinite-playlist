import { decryptAccountMergeToken, mergeAccounts } from "@infinite-playlist/auth";

import { withSession } from "@/lib/api/with-session";
import { clearAccountMergeCookie, readAccountMergeCookie } from "@/lib/account/account-merge-cookie";

/**
 * Merges the users in the account merge cookie: the provider's user into the signed-in user.
 * Responds 409 if the cookie is missing, expired, or was made for a different signed-in user.
 */
export const POST = withSession(async (_request, session) => {
  const token = await readAccountMergeCookie();
  const users = token ? await decryptAccountMergeToken(token) : null;
  if (!users || users.keepUserId !== session.user.id) {
    return Response.json({ error: "No account merge to complete" }, { status: 409 });
  }

  await mergeAccounts(users);
  await clearAccountMergeCookie();
  return new Response(null, { status: 204 });
});
