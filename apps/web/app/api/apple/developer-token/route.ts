import { createDeveloperToken } from "@/lib/providers/apple-music/developer-token";
import { withSession } from "@/lib/api/with-session";

export const GET = withSession(() => {
  try {
    const { token, expiresAt } = createDeveloperToken();
    return Response.json({ token, expiresAt });
  } catch (err) {
    console.error("developer-token for apple music creation failed", err);
    const message =
      err instanceof Error ? err.message : "apple music unknown error";
    return Response.json({ error: message }, { status: 500 });
  }
});
