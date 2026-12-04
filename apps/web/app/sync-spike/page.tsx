import { auth, listAuthorisedProviders } from "@infinite-playlist/auth";
import { headers } from "next/headers";
import { redirect } from "next/navigation";

import { toMusicProvider } from "@infinite-playlist/shared-types";
import CreatePlaylist from "./create-playlist";

export default async function SyncSpike() {
  const requestHeaders = await headers();
  const session = await auth.api.getSession({ headers: requestHeaders });

  if (!session) {
    redirect("/");
  }

  const authorisedProviders = await listAuthorisedProviders(session.user.id);

  const lastLoginProvider = toMusicProvider(session.user?.lastLoginMethod);
  const currentProvider =
    authorisedProviders.find((p) => p === lastLoginProvider) ??
    authorisedProviders[0] ??
    null;

  return (
    <CreatePlaylist
      currentProvider={currentProvider}
      authorisedProviders={authorisedProviders}
    />
  );
}
