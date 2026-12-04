import { useState } from "react";

type NewPlaylistFormProps = {
  onCreate: (name: string, description: string) => void;
};

export function NewPlaylistForm({ onCreate }: NewPlaylistFormProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");

  return (
    <form
      style={{ display: "flex", gap: 8, flexWrap: "wrap", margin: "1rem 0" }}
      onSubmit={(e) => {
        e.preventDefault();
        onCreate(name.trim(), description.trim());
      }}
    >
      <input
        value={name}
        onChange={(e) => setName(e.target.value)}
        placeholder="playlist name"
      />
      <input
        value={description}
        onChange={(e) => setDescription(e.target.value)}
        placeholder="description"
      />
      <button type="submit" disabled={!name.trim()}>
        Create playlist
      </button>
    </form>
  );
}
