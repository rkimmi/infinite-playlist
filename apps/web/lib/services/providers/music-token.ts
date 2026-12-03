import type { MusicProvider } from "@infinite-playlist/shared-types";

type MusicTokenResponse = { accessToken?: string; error?: string };

/** Fetches the signed-in user's music provider access token */
export async function fetchMusicAccessToken(provider: MusicProvider): Promise<string> {
  const res = await fetch(`/api/music/${provider}/token`);
  const body = (await res.json().catch(() => ({}))) as MusicTokenResponse;
  if (!res.ok || !body.accessToken) {
    throw new Error(`${provider} token: ${body.error ?? res.statusText}`);
  }
  return body.accessToken;
}
