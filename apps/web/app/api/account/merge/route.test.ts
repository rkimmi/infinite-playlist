import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({
  decryptAccountMergeToken: vi.fn(),
  mergeAccounts: vi.fn(),
}));
const cookie = vi.hoisted(() => ({
  readAccountMergeCookie: vi.fn(),
  clearAccountMergeCookie: vi.fn(),
}));

vi.mock("@infinite-playlist/auth", () => auth);
vi.mock("@/lib/account/account-merge-cookie", () => cookie);
vi.mock("@/lib/api/with-session", () => ({
  withSession:
    (handler: (request: Request, session: unknown) => Promise<Response>) => (request: Request) =>
      handler(request, { user: { id: "user-b" } }),
}));

import { POST } from "./route";

const merge = () => POST(new Request("http://localhost/api/account/merge", { method: "POST" }), undefined);

describe("POST /api/account/merge", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    cookie.readAccountMergeCookie.mockResolvedValue("token");
    auth.decryptAccountMergeToken.mockResolvedValue({ keepUserId: "user-b", removeUserId: "user-a" });
  });

  it("merges the provider's user into the signed-in user and clears the cookie", async () => {
    const res = await merge();

    expect(auth.mergeAccounts).toHaveBeenCalledWith({ keepUserId: "user-b", removeUserId: "user-a" });
    expect(cookie.clearAccountMergeCookie).toHaveBeenCalled();
    expect(res.status).toBe(204);
  });

  it("refuses without a cookie", async () => {
    cookie.readAccountMergeCookie.mockResolvedValue(null);

    const res = await merge();

    expect(auth.mergeAccounts).not.toHaveBeenCalled();
    expect(res.status).toBe(409);
  });

  it("refuses when the token is expired or edited", async () => {
    auth.decryptAccountMergeToken.mockResolvedValue(null);

    const res = await merge();

    expect(auth.mergeAccounts).not.toHaveBeenCalled();
    expect(res.status).toBe(409);
  });

  it("refuses when the cookie was made for a different signed-in user", async () => {
    auth.decryptAccountMergeToken.mockResolvedValue({ keepUserId: "user-c", removeUserId: "user-a" });

    const res = await merge();

    expect(auth.mergeAccounts).not.toHaveBeenCalled();
    expect(res.status).toBe(409);
  });
});
