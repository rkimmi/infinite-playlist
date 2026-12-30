import { cookies } from "next/headers";
import { ACCOUNT_MERGE_COOKIE } from "@infinite-playlist/auth";

/** Reads the account merge cookie, set by better-auth's validateUserInfo hook when a link conflicts */
export async function readAccountMergeCookie(): Promise<string | null> {
  return (await cookies()).get(ACCOUNT_MERGE_COOKIE)?.value ?? null;
}

export async function clearAccountMergeCookie() {
  (await cookies()).delete(ACCOUNT_MERGE_COOKIE);
}
