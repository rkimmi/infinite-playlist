import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("./auth", () => ({
  auth: { $context: Promise.resolve({ secretConfig: "test-secret-at-least-32-characters-long" }) },
}));
vi.mock("@infinite-playlist/db", () => ({ db: {} }));

import {
  ACCOUNT_MERGE_TOKEN_TTL_MS,
  decryptAccountMergeToken,
  encryptAccountMergeToken,
} from "./account-merge";

describe("account merge token", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("decrypts to the user id it was created with", async () => {
    const token = await encryptAccountMergeToken("user-b");

    expect(token).not.toContain("user-b");
    expect(await decryptAccountMergeToken(token)).toBe("user-b");
  });

  it("returns null once it has expired", async () => {
    vi.useFakeTimers();
    const token = await encryptAccountMergeToken("user-b");

    vi.advanceTimersByTime(ACCOUNT_MERGE_TOKEN_TTL_MS + 1);

    expect(await decryptAccountMergeToken(token)).toBeNull();
  });

  it("returns null when the token has been edited", async () => {
    const token = await encryptAccountMergeToken("user-b");
    const edited = token.slice(0, -1) + (token.endsWith("0") ? "1" : "0");

    expect(await decryptAccountMergeToken(edited)).toBeNull();
  });

  it("returns null for a value that isn't a token", async () => {
    expect(await decryptAccountMergeToken("not-a-token")).toBeNull();
  });
});
