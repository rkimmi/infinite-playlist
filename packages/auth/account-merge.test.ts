import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("./auth", () => ({
  auth: { $context: Promise.resolve({ secretConfig: "test-secret-at-least-32-characters-long" }) },
}));

const db = vi.hoisted(() => ({ owner: null as { userId: string } | null, fails: false }));
vi.mock("@infinite-playlist/db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: () =>
            db.fails
              ? Promise.reject(new Error("database down"))
              : Promise.resolve(db.owner ? [db.owner] : []),
        }),
      }),
    }),
  },
}));

import {
  ACCOUNT_MERGE_COOKIE,
  ACCOUNT_MERGE_TOKEN_TTL_MS,
  decryptAccountMergeToken,
  encryptAccountMergeToken,
  setAccountMergeCookie,
} from "./account-merge";

const users = { keepUserId: "user-b", removeUserId: "user-a" };

describe("account merge token", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("decrypts to the users it was created with", async () => {
    const token = await encryptAccountMergeToken(users);

    expect(token).not.toContain("user-b");
    expect(await decryptAccountMergeToken(token)).toEqual(users);
  });

  it("returns null once it has expired", async () => {
    vi.useFakeTimers();
    const token = await encryptAccountMergeToken(users);

    vi.advanceTimersByTime(ACCOUNT_MERGE_TOKEN_TTL_MS + 1);

    expect(await decryptAccountMergeToken(token)).toBeNull();
  });

  it("returns null when the token has been edited", async () => {
    const token = await encryptAccountMergeToken(users);
    const edited = token.slice(0, -1) + (token.endsWith("0") ? "1" : "0");

    expect(await decryptAccountMergeToken(edited)).toBeNull();
  });

  it("returns null for a value that isn't a token", async () => {
    expect(await decryptAccountMergeToken("not-a-token")).toBeNull();
  });
});

describe("setAccountMergeCookie", () => {
  const ctx = {
    context: {
      socialProviders: [{ id: "spotify", accountSubject: ({ profile }: { profile: { id: string } }) => profile.id }],
      logger: { error: vi.fn() },
    },
    setCookie: vi.fn(),
  };
  type Args = Parameters<typeof setAccountMergeCookie>;
  const run = (action: string, oauth?: object) =>
    setAccountMergeCookie(
      { user: { id: "user-b" }, source: { action, method: oauth ? "oauth" : "email", oauth } } as Args[0],
      ctx as unknown as Args[1],
    );
  const linkSpotify = () => run("link-account", { providerId: "spotify", profile: { id: "spotify-123" } });

  beforeEach(() => {
    vi.clearAllMocks();
    db.owner = null;
    db.fails = false;
  });

  it("sets the cookie with both users when the provider account is another user's login", async () => {
    db.owner = { userId: "user-a" };

    expect(await linkSpotify()).toBeUndefined();

    expect(ctx.setCookie).toHaveBeenCalledWith(ACCOUNT_MERGE_COOKIE, expect.any(String), expect.anything());
    const token = ctx.setCookie.mock.calls[0][1] as string;
    expect(await decryptAccountMergeToken(token)).toEqual(users);
  });

  it("does nothing when nobody has the provider account as a login", async () => {
    expect(await linkSpotify()).toBeUndefined();
    expect(ctx.setCookie).not.toHaveBeenCalled();
  });

  it("does nothing when the provider account is already the signed-in user's", async () => {
    db.owner = { userId: "user-b" };

    expect(await linkSpotify()).toBeUndefined();
    expect(ctx.setCookie).not.toHaveBeenCalled();
  });

  it("does nothing for sign-ins and sign-ups", async () => {
    db.owner = { userId: "user-a" };

    expect(await run("sign-in", { providerId: "spotify", profile: { id: "spotify-123" } })).toBeUndefined();
    expect(await run("create-user", { providerId: "spotify", profile: { id: "spotify-123" } })).toBeUndefined();
    expect(await run("create-user")).toBeUndefined();
    expect(ctx.setCookie).not.toHaveBeenCalled();
  });

  it("never rejects, even when the lookup fails", async () => {
    db.fails = true;

    expect(await linkSpotify()).toBeUndefined();
    expect(ctx.setCookie).not.toHaveBeenCalled();
    expect(ctx.context.logger.error).toHaveBeenCalled();
  });
});
