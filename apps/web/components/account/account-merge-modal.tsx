"use client";

import { useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { AUTH_PROVIDER_LABELS, type AuthProvider } from "@infinite-playlist/shared-types";

import { readAccountMergeOffer } from "@/lib/account/errors";
import { mergeAccount } from "@/lib/services/provider-auth.service";
import Modal from "../modal";

export default function AccountMergeModal() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const close = () => router.replace(pathname);

  const provider = readAccountMergeOffer(params);
  return provider ? <MergePrompt provider={provider} onClose={close} /> : null;
}

function MergePrompt({ provider, onClose }: { provider: AuthProvider; onClose: () => void }) {
  const [busy, setBusy] = useState(false);
  const [mergeError, setMergeError] = useState<string | null>(null);

  async function merge() {
    setBusy(true);
    setMergeError(null);
    try {
      await mergeAccount();
      onClose();
    } catch (err) {
      setMergeError((err as Error).message);
      setBusy(false);
    }
  }

  return (
    <Modal
      title="Merge accounts?"
      onClose={busy ? () => {} : onClose}
      closeOnBackdropClick={false}
    >
      <p>
        This {AUTH_PROVIDER_LABELS[provider]} account is registered to a different user account.
        Would you like to merge these user accounts?
      </p>
      <p>
        Merging moves login methods and registered music providers onto this account.
        This can't be undone.
      </p>
      {mergeError && <p style={{ color: "#b91c1c" }}>{mergeError}</p>}
      <div style={{ display: "flex", gap: 8, justifyContent: "flex-end" }}>
        <button onClick={onClose} disabled={busy}>
          Not now
        </button>
        <button onClick={() => void merge()} disabled={busy}>
          Merge accounts
        </button>
      </div>
    </Modal>
  );
}
