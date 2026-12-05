import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  ACCOUNT_MERGE_TOKEN_TTL_MS: 10 * 60 * 1000,
  encryptAccountMergeToken: vi.fn(),
  decryptAccountMergeToken: vi.fn(),
  mergeAccounts: vi.fn(),
}));
const cookie = vi.hoisted(() => ({
  setAccountMergeCookie: vi.fn(),
  readAccountMergeCookie: vi.fn(),
  clearAccountMergeCookie: vi.fn(),
}));
const signedIn = vi.hoisted(() => ({ userId: "user-a", createdAt: new Date() }));

vi.mock("@infinite-playlist/auth", () => auth);
vi.mock("@/lib/account/account-merge-cookie", () => cookie);
vi.mock("@/lib/api/with-session", () => ({
  withSession:
    (handler: (request: Request, session: unknown) => Promise<Response>) => (request: Request) =>
      handler(request, {
        user: { id: signedIn.userId },
        session: { createdAt: signedIn.createdAt },
      }),
}));

import { GET } from "./route";

function complete(returnTo = "/page") {
  const url = `http://localhost/api/account/merge?${new URLSearchParams({ returnTo })}`;
  return GET(new Request(url), undefined);
}

describe("GET /api/account/merge", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    signedIn.createdAt = new Date();
    cookie.readAccountMergeCookie.mockResolvedValue("token");
    auth.decryptAccountMergeToken.mockResolvedValue("user-b");
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("merges the signed-in user into the user from the cookie, then returns to returnTo", async () => {
    const res = await complete();

    expect(auth.mergeAccounts).toHaveBeenCalledWith({ keepUserId: "user-b", removeUserId: "user-a" });
    expect(cookie.clearAccountMergeCookie).toHaveBeenCalled();
    expect(res.status).toBe(303);
    expect(res.headers.get("Location")).toBe("/page");
  });

  it("fails without merging when there is no cookie", async () => {
    cookie.readAccountMergeCookie.mockResolvedValue(null);

    const res = await complete();

    expect(auth.mergeAccounts).not.toHaveBeenCalled();
    expect(res.headers.get("Location")).toBe("/page?error=account_merge_failed");
  });

  it("fails without merging when the token is expired or edited", async () => {
    auth.decryptAccountMergeToken.mockResolvedValue(null);

    const res = await complete();

    expect(auth.mergeAccounts).not.toHaveBeenCalled();
    expect(res.headers.get("Location")).toBe("/page?error=account_merge_failed");
  });

  it("fails without merging when the sign-in is older than the token's lifetime", async () => {
    signedIn.createdAt = new Date(Date.now() - auth.ACCOUNT_MERGE_TOKEN_TTL_MS - 1000);

    const res = await complete();

    expect(auth.mergeAccounts).not.toHaveBeenCalled();
    expect(res.headers.get("Location")).toBe("/page?error=account_merge_failed");
  });

  it("fails when the merge throws", async () => {
    auth.mergeAccounts.mockRejectedValue(new Error("Account to merge no longer exists"));

    const res = await complete();

    expect(res.headers.get("Location")).toBe("/page?error=account_merge_failed");
  });

  it.each(["//banana.com", "https://evil-banana.com", "evil-banana"])("only returns within the app (%s)", async (returnTo) => {
    const res = await complete(returnTo);

    expect(res.headers.get("Location")).toBe("/");
  });
});
