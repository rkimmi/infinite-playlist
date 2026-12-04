/**
 * Chunks list items to length of `size`. Persists item ordering and does not modify the input array.
 *
 * @param items The list to split.
 * @param size The most items a chunk can hold. Must be at least 1.
 * @returns The chunks in order. Every chunk has `size` items except the last, which
 *   holds whatever is left. An empty list gives no chunks.
 * @throws If `size` is less than 1.
 *
 * @example
 * chunk(["a", "b", "c", "d", "e"], 2); // [["a", "b"], ["c", "d"], ["e"]]
 */
export function chunk<T>(items: T[], size: number): T[][] {
  if (size < 1) throw new Error(`chunk size must be at least 1, got ${size}`);
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}
