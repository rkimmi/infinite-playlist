import { AUTH_PROVIDERS, type AuthProvider } from "@infinite-playlist/shared-types";

export const ACCOUNT_MERGE_PROVIDER_PARAM = "merge_provider";

/**
 * The login provider to offer to merge accounts for
 */
export function readAccountMergeOffer(params: URLSearchParams): AuthProvider | null {
  const provider = params.get(ACCOUNT_MERGE_PROVIDER_PARAM) as AuthProvider | null;
  const ownedByOtherUser = params.get("error") === "account_already_linked_to_different_user";
  return ownedByOtherUser && provider && AUTH_PROVIDERS.includes(provider) ? provider : null;
}
