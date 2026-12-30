import {
  MUSIC_PROVIDER_LABELS,
  MUSIC_PROVIDERS,
  MusicProvider,
} from "@infinite-playlist/shared-types";

import { ProviderLinkModal } from "@/components";

type ProviderPickerProps = {
  activeProvider: MusicProvider | null;
  authorisedProviders: MusicProvider[];
  pendingProvider: MusicProvider | null;
  busy: boolean;
  onChoose: (provider: MusicProvider) => void;
  onContinue: () => void;
};

export function ProviderPicker({
  activeProvider,
  authorisedProviders,
  pendingProvider,
  busy,
  onChoose,
  onContinue,
}: ProviderPickerProps) {
  return (
    <section style={{ display: "flex", gap: 8, alignItems: "center", margin: "1rem 0" }}>
      <label htmlFor="provider">Choose provider</label>
      <select
        id="provider"
        value={pendingProvider ?? activeProvider ?? ""}
        onChange={(e) => onChoose(e.target.value as MusicProvider)}
        disabled={busy}
      >
        <option value="" disabled>
          select provider
        </option>
        {MUSIC_PROVIDERS.map((key) => (
          <option key={key} value={key}>
            {MUSIC_PROVIDER_LABELS[key]}
            {authorisedProviders.includes(key) ? "" : " (not authorised)"}
          </option>
        ))}
      </select>
      {/* Apple Music's authorisation popup must open from a click */}
      {pendingProvider && (
        <button onClick={onContinue} disabled={busy}>
          Continue to authorise {MUSIC_PROVIDER_LABELS[pendingProvider]}
        </button>
      )}
      <ProviderLinkModal />
    </section>
  );
}
