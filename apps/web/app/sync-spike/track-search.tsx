import { useState } from "react";
import { TrackSearchResult } from "@/lib/providers";

type TrackSearchProps = {
  providerLabel: string | null;
  results: TrackSearchResult[];
  busy: boolean;
  onSearch: (term: string) => void;
  onAdd: (result: TrackSearchResult) => void;
};

export function TrackSearch({ providerLabel, results, busy, onSearch, onAdd }: TrackSearchProps) {
  const [term, setTerm] = useState("");

  return (
    <>
      <form
        style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "1rem 0" }}
        onSubmit={(e) => {
          e.preventDefault();
          if (term.trim()) onSearch(term.trim());
        }}
      >
        <input
          value={term}
          onChange={(e) => setTerm(e.target.value)}
          placeholder={`search ${providerLabel ?? ""} songs`}
        />
        <button type="submit" disabled={!providerLabel}>
          Search
        </button>
      </form>

      <ul>
        {results.map((song) => (
          <li key={song.id} style={{ margin: "6px 0" }}>
            {song.attributes.artistName} — {song.attributes.name}{" "}
            <button onClick={() => onAdd(song)} disabled={busy}>
              ＋ add
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
