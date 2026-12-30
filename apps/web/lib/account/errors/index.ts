import { AUTH_PROVIDER_LABELS, AUTH_PROVIDERS, type AuthProvider } from "@infinite-playlist/shared-types";

export const PROVIDER_LINK_PARAM = "link_provider";

export type ProviderLinkError =
  | { kind: "merge"; provider: AuthProvider }
  | { kind: "failed"; provider: AuthProvider; reason: string };

const LINK_ERROR_REASONS: Record<string, (label: string) => string> = {
  access_denied: (label) => `Access wasn't granted on ${label}.`,
  unable_to_get_user_info: (label) => `${label} didn't return your account details.`,
  unable_to_link_account: (label) => `Your ${label} account couldn't be linked.`,
};

/**
 * Reads the error that linking a login provider redirected back with, if any
 */
export function readProviderLinkError(params: URLSearchParams): ProviderLinkError | null {
  const provider = params.get(PROVIDER_LINK_PARAM) as AuthProvider | null;
  const error = params.get("error");
  if (!error || !provider || !AUTH_PROVIDERS.includes(provider)) return null;

  if (error === "account_already_linked_to_different_user") return { kind: "merge", provider };

  const reason =
    params.get("error_description") ??
    LINK_ERROR_REASONS[error]?.(AUTH_PROVIDER_LABELS[provider]) ??
    error;
  return { kind: "failed", provider, reason };
}
