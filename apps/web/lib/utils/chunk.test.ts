import { describe, expect, it } from "vitest";
import { chunk } from "./chunk";

describe("chunk", () => {
  it("splits items into chunks of specified size, keeping their order", () => {
    expect(chunk([1, 2, 3, 4], 2)).toEqual([
      [1, 2],
      [3, 4],
    ]);
  });

  it("puts the leftover items in a smaller last chunk", () => {
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it("returns a single chunk when there are fewer items than the size", () => {
    expect(chunk([1, 2, 3], 20)).toEqual([[1, 2, 3]]);
  });

  it("returns no chunks for an empty list", () => {
    expect(chunk([], 20)).toEqual([]);
  });

  it("does not modify the input array", () => {
    const items = [1, 2, 3];
    chunk(items, 2);
    expect(items).toEqual([1, 2, 3]);
  });

  it("throws when the size is less than 1", () => {
    expect(() => chunk([1, 2], 0)).toThrow();
  });
});
