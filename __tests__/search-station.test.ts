import { describe, it, expect, beforeEach, vi } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

// Mock the fs module to use our fixture data
vi.mock("node:fs", async () => {
  const actual = await vi.importActual<typeof import("node:fs")>("node:fs");
  return {
    ...actual,
    readFileSync: vi.fn((path: string, encoding: string) => {
      if (typeof path === "string" && path.endsWith("stations.json")) {
        return actual.readFileSync(
          resolve(__dirname, "fixtures/stations-sample.json"),
          encoding,
        );
      }
      return actual.readFileSync(path, encoding);
    }),
  };
});

import { searchStations, resetIndex } from "../src/data/stations.js";
import { handleSearchStation } from "../src/tools/search-station.js";

describe("searchStations", () => {
  beforeEach(() => {
    resetIndex();
  });

  it("finds exact English match", () => {
    const results = searchStations("Ginza");
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].station.nameEn).toBe("Ginza");
    expect(results[0].score).toBe(100);
  });

  it("finds exact Japanese match", () => {
    const results = searchStations("銀座");
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].station.nameJa).toBe("銀座");
  });

  it("finds partial match", () => {
    const results = searchStations("Shin");
    expect(results.length).toBeGreaterThan(0);
    // Should match Shinjuku, Shinjuku-sanchome, Shibuya
    const names = results.map((r) => r.station.nameEn);
    expect(names.some((n) => n.startsWith("Shin"))).toBe(true);
  });

  it("handles hiragana search", () => {
    const results = searchStations("ぎんざ");
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].station.nameJa).toBe("銀座");
  });

  it("returns empty for no match", () => {
    const results = searchStations("Nonexistent Station XYZ123");
    expect(results.length).toBe(0);
  });

  it("tolerates typos via Levenshtein", () => {
    const results = searchStations("Ginsa"); // typo: Ginsa instead of Ginza
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].station.nameEn).toBe("Ginza");
  });

  it("strips 'Station' suffix", () => {
    const results = searchStations("Ginza Station");
    expect(results.length).toBeGreaterThan(0);
    expect(results[0].station.nameEn).toBe("Ginza");
  });

  it("respects limit parameter", () => {
    const results = searchStations("Shin", 2);
    expect(results.length).toBeLessThanOrEqual(2);
  });
});

describe("handleSearchStation tool", () => {
  beforeEach(() => {
    resetIndex();
  });

  it("returns formatted results", async () => {
    const result = await handleSearchStation({ query: "Ginza" });
    expect(result.isError).toBeUndefined();
    expect(result.content[0].type).toBe("text");
    const text = (result.content[0] as { type: "text"; text: string }).text;
    expect(text).toContain("Ginza");
    expect(text).toContain("銀座");
  });

  it("returns message for no results", async () => {
    const result = await handleSearchStation({ query: "ZZZZZZZ" });
    expect(result.isError).toBeUndefined();
    const text = (result.content[0] as { type: "text"; text: string }).text;
    expect(text).toContain("No stations found");
  });
});
