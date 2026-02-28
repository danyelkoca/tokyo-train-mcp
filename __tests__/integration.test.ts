import { describe, it, expect, vi, beforeAll, afterAll } from "vitest";
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { z } from "zod";

// Mock fs to use fixture data for stations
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

import { handleSearchStation } from "../src/tools/search-station.js";

describe("MCP Integration", () => {
  let server: McpServer;
  let client: Client;
  let clientTransport: InMemoryTransport;
  let serverTransport: InMemoryTransport;

  beforeAll(async () => {
    server = new McpServer({
      name: "test-tokyo-train",
      version: "1.0.0",
    });

    // Register a single tool for integration test
    server.registerTool(
      "search-station",
      {
        description: "Search for train stations",
        inputSchema: {
          query: z.string().describe("Station name to search for"),
        },
        annotations: {
          readOnlyHint: true,
          openWorldHint: true,
        },
      },
      async (args) => handleSearchStation(args),
    );

    [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();

    client = new Client({ name: "test-client", version: "1.0.0" });

    await server.connect(serverTransport);
    await client.connect(clientTransport);
  });

  afterAll(async () => {
    await client.close();
    await serverTransport.close();
  });

  it("lists tools", async () => {
    const tools = await client.listTools();
    expect(tools.tools.length).toBe(1);
    expect(tools.tools[0].name).toBe("search-station");
  });

  it("calls search-station tool", async () => {
    const result = await client.callTool({
      name: "search-station",
      arguments: { query: "Ginza" },
    });

    expect(result.content).toBeDefined();
    expect(Array.isArray(result.content)).toBe(true);
    const textContent = result.content[0] as { type: string; text: string };
    expect(textContent.type).toBe("text");
    expect(textContent.text).toContain("Ginza");
    expect(textContent.text).toContain("銀座");
  });

  it("handles no results gracefully", async () => {
    const result = await client.callTool({
      name: "search-station",
      arguments: { query: "NONEXISTENT999" },
    });

    const textContent = result.content[0] as { type: string; text: string };
    expect(textContent.text).toContain("No stations found");
  });
});
