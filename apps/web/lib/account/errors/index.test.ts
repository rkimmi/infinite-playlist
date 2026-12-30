import { describe, expect, it } from "vitest";
import { readAccountMergeOffer } from ".";

const read = (query: string) => readAccountMergeOffer(new URLSearchParams(query));

describe("readAccountMergeOffer", () => {
  it("offers to merge accounts when the login belongs to another user", () => {
    expect(read("merge_provider=spotify&error=account_already_linked_to_different_user")).toBe(
      "spotify",
    );
  });

  it("offers no account merge for other auth failures", () => {
    expect(read("merge_provider=tidal&error=access_denied")).toBeNull();
  });

  it("offers no account merge without a login provider", () => {
    expect(read("error=account_already_linked_to_different_user")).toBeNull();
    expect(read("merge_provider=apple_music&error=account_already_linked_to_different_user")).toBeNull();
  });

  it("offers no account merge when nothing failed", () => {
    expect(read("merge_provider=spotify")).toBeNull();
    expect(read("")).toBeNull();
  });
});
