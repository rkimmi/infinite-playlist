import { describe, expect, it } from "vitest";
import { readProviderLinkError } from ".";

const read = (query: string) => readProviderLinkError(new URLSearchParams(query));

describe("readProviderLinkError", () => {
  it("offers to merge accounts when the login belongs to another user", () => {
    expect(read("link_provider=spotify&error=account_already_linked_to_different_user")).toEqual({
      kind: "merge",
      provider: "spotify",
    });
  });

  it("gives the provider's error description as the reason", () => {
    expect(read("link_provider=spotify&error=access_denied&error_description=User+said+no")).toEqual({
      kind: "failed",
      provider: "spotify",
      reason: "User said no",
    });
  });

  it("gives a readable reason for known errors without a description", () => {
    expect(read("link_provider=tidal&error=access_denied")).toEqual({
      kind: "failed",
      provider: "tidal",
      reason: "Access wasn't granted on Tidal.",
    });
  });

  it("gives the error code as the reason for unknown errors", () => {
    expect(read("link_provider=tidal&error=no_code")).toEqual({
      kind: "failed",
      provider: "tidal",
      reason: "no_code",
    });
  });

  it("reads no error without a login provider", () => {
    expect(read("error=account_already_linked_to_different_user")).toBeNull();
    expect(read("link_provider=apple_music&error=access_denied")).toBeNull();
  });

  it("reads no error when nothing failed", () => {
    expect(read("link_provider=spotify")).toBeNull();
    expect(read("")).toBeNull();
  });
});
