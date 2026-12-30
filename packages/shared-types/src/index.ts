export const MUSIC_PROVIDERS = ["spotify", "tidal", "apple_music"] as const;
export type MusicProvider = (typeof MUSIC_PROVIDERS)[number];

export const MUSIC_PROVIDER_LABELS: Record<MusicProvider, string> = {
  spotify: "Spotify",
  tidal: "Tidal",
  apple_music: "Apple Music",
};

export const AUTH_PROVIDERS = ["credential", "apple", "spotify", "tidal"] as const;
export type AuthProvider = (typeof AUTH_PROVIDERS)[number];

export const AUTH_PROVIDER_LABELS: Record<AuthProvider, string> = {
  credential: "Email",
  apple: "Apple",
  spotify: "Spotify",
  tidal: "Tidal",
};

/**
 * Login providers that also grant music library access.
 */
export const AUTH_TO_MUSIC_PROVIDER: Partial<Record<AuthProvider, MusicProvider>> = {
  spotify: "spotify",
  tidal: "tidal",
};

export function toMusicProvider(authProvider: string | null | undefined): MusicProvider | null {
  return AUTH_TO_MUSIC_PROVIDER[authProvider as AuthProvider] ?? null;
}

/** The OAuth login provider that also grants music provider access */
export function findOAuthProvider(musicProvider: MusicProvider): AuthProvider | null {
  const entry = Object.entries(AUTH_TO_MUSIC_PROVIDER).find(([, music]) => music === musicProvider);
  return entry ? (entry[0] as AuthProvider) : null;
}

export interface Track {
  id: string;
  provider: MusicProvider;
  title: string;
  artist: string;
  durationMs: number;
}

export const PLAYLIST_ROLES = ["owner", "maintainer", "spectator"] as const;
export type PlaylistRole = (typeof PLAYLIST_ROLES)[number];

/** Roles that can modify a playlist. */
export const PLAYLIST_EDITOR_ROLES: PlaylistRole[] = ["owner", "maintainer"];
