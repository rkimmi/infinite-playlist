import { cookies } from "next/headers";
import { ACCOUNT_MERGE_TOKEN_TTL_MS } from "@infinite-playlist/auth";

const ACCOUNT_MERGE_COOKIE = "account_merge";

/**
 * Adds a Set-Cookie header to the current response to store the account merge cookie.
 * Needed to keep the previous user id available to merge accounts, after logging into a different provider.
 */
export async function setAccountMergeCookie(token: string) {
  (await cookies()).set(ACCOUNT_MERGE_COOKIE, token, {
    httpOnly: true,
    secure: true,
    // Lax so the cookie comes back on the redirect from the provider's sign-in
    sameSite: "lax",
    path: "/",
    maxAge: ACCOUNT_MERGE_TOKEN_TTL_MS / 1000,
  });
}

export async function readAccountMergeCookie(): Promise<string | null> {
  return (await cookies()).get(ACCOUNT_MERGE_COOKIE)?.value ?? null;
}

export async function clearAccountMergeCookie() {
  (await cookies()).delete(ACCOUNT_MERGE_COOKIE);
}
