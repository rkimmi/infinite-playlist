import { findOAuthProvider, type MusicProvider } from "@infinite-playlist/shared-types";

import { authClient } from "@/lib/auth-client";
import { AppleMusic } from "@/lib/providers/apple-music/apple-music";
import { ACCOUNT_MERGE_PROVIDER_PARAM } from "@/lib/account/errors";

export type ProviderAuthoriser = {
  /* Loads whatever is needed to authorise the music provider */
  prepare?: () => Promise<void>;
  /* Authorises the user against a music provider and persists this access in the db */
  authorise: () => Promise<void>;
};

export function getProviderAuthoriser(provider: MusicProvider): ProviderAuthoriser {
  const loginProvider = findOAuthProvider(provider);
  if (loginProvider) {
    return {
      // Links music provider via OAuth, uses better-auth's linkSocial.
      // Allows users to use the music provider as a login provider as well
      authorise: async () => {
        const { error } = await authClient.linkSocial({
          provider: loginProvider,
          callbackURL: window.location.pathname,
          errorCallbackURL: `${window.location.pathname}?${ACCOUNT_MERGE_PROVIDER_PARAM}=${loginProvider}`,
        });
        if (error) throw new Error(error.message);
      },
    };
  }

  switch (provider) {
    case "apple_music": {
      const appleMusic = new AppleMusic();
      return {
        prepare: () => appleMusic.load(),
        // Links music provider via explicit authorisation
        authorise: async () => {
          const token = await appleMusic.authorize();
          const res = await fetch("/api/music/apple_music/token", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token }),
          });
          if (!res.ok) throw new Error(`Saving Apple Music token failed (${res.status})`);
        },
      };
    }
    default:
      throw new Error(`No way to authorise ${provider}`);
  }
}

/** Merges the user that owns the provider login, found when linking it failed, into the signed-in user */
export async function mergeAccount() {
  const res = await fetch("/api/account/merge", { method: "POST" });
  if (!res.ok) throw new Error(`Merging accounts failed (${res.status})`);
}
