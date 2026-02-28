import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cacheClear } from "../src/data/cache.js";

// We need to mock fetch globally
const mockFetch = vi.fn();
vi.stubGlobal("fetch", mockFetch);

// Import after mocking
const { fetchODPT } = await import("../src/data/api.js");

describe("fetchODPT", () => {
  beforeEach(() => {
    mockFetch.mockReset();
    cacheClear();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("fetches data via worker with correct URL", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [{ id: "test" }],
    });

    const result = await fetchODPT("odpt:Station", { "owl:sameAs": "odpt.Station:TokyoMetro.Ginza.Ginza" });

    expect(mockFetch).toHaveBeenCalledOnce();
    const url = new URL(mockFetch.mock.calls[0][0]);
    expect(url.pathname).toBe("/stations");
    expect(url.searchParams.get("id")).toBe("odpt.Station:TokyoMetro.Ginza.Ginza");
    expect(result).toEqual([{ id: "test" }]);
  });

  it("throws on API error", async () => {
    mockFetch.mockResolvedValueOnce({
      ok: false,
      status: 401,
      text: async () => "Unauthorized",
    });

    await expect(fetchODPT("odpt:Station")).rejects.toThrow("API error 401");
  });

  it("throws on unknown resource type", async () => {
    await expect(fetchODPT("odpt:FakeResource")).rejects.toThrow("Unknown resource type");
  });

  it("uses cache on repeated calls", async () => {
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => [{ id: "cached" }],
    });

    // First call with cache TTL
    const result1 = await fetchODPT("odpt:Station", undefined, 60000);
    // Second call should use cache
    const result2 = await fetchODPT("odpt:Station", undefined, 60000);

    expect(mockFetch).toHaveBeenCalledOnce();
    expect(result1).toEqual(result2);
  });
});
