import { getMusicAccessToken, saveStoredToken } from "@infinite-playlist/auth";
import { isLoginMusicProvider, MUSIC_PROVIDERS, MusicProvider } from "@infinite-playlist/shared-types";

import { withSession } from "@/lib/api/with-session";

type Context = { params: Promise<{ provider: string }> };

function isMusicProvider(value: string): value is MusicProvider {
  return MUSIC_PROVIDERS.includes(value as MusicProvider);
}

// Returns the signed-in user's access token for a music provider.
export const GET = withSession<Context>(async (_request, session, { params }) => {
  const { provider } = await params;
  if (!isMusicProvider(provider)) {
    return Response.json({ error: "Unknown provider" }, { status: 400 });
  }

  try {
    const accessToken = await getMusicAccessToken(session.user.id, provider);
    if (!accessToken) {
      return Response.json({ error: "Provider not authorised" }, { status: 404 });
    }
    return Response.json({ accessToken });
  } catch (err) {
    console.error(`getting ${provider} access token failed`, err);
    return Response.json({ error: "Failed to get access token" }, { status: 502 });
  }
});

// Saves a music provider authorisation token for the signed-in user
// Throws for providers that receive authorisation via the login/authentication token
export const POST = withSession<Context>(async (request, session, { params }) => {
  const { provider } = await params;
  if (!isMusicProvider(provider)) {
    return Response.json({ error: "Unknown provider" }, { status: 400 });
  }
  if (isLoginMusicProvider(provider)) {
    return Response.json({ error: "Provider token comes from its login account" }, { status: 400 });
  }

  const { token } = (await request.json().catch(() => ({}))) as { token?: unknown };
  if (typeof token !== "string" || !token) {
    return Response.json({ error: "Missing token" }, { status: 400 });
  }

  await saveStoredToken(session.user.id, provider, token);
  return new Response(null, { status: 204 });
});
