#!/usr/bin/env node

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

import { handleSearchStation } from "./tools/search-station.js";
import { handleGetDepartures } from "./tools/get-departures.js";
import { handleGetServiceAlerts } from "./tools/get-service-alerts.js";
import { handleGetFare } from "./tools/get-fare.js";
import { handleGetStationInfo } from "./tools/get-station-info.js";
import { handleGetLineStatus } from "./tools/get-line-status.js";

const server = new McpServer({
  name: "tokyo-train-mcp",
  version: "1.0.0",
});

// 1. search-station
server.registerTool(
  "search-station",
  {
    description:
      "Search for train stations in Tokyo/Japan by name. Supports Japanese, English, and romanized input with fuzzy matching. Use this first to find station IDs for other tools.",
    inputSchema: {
      query: z
        .string()
        .describe(
          "Station name to search for (Japanese, English, or romanized)",
        ),
    },
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
  async (args) => handleSearchStation(args),
);

// 2. get-departures
server.registerTool(
  "get-departures",
  {
    description:
      "Get upcoming train departures from a station. Shows scheduled times, destinations, train types, and real-time delay information when available.",
    inputSchema: {
      station_id: z
        .string()
        .describe(
          "Station ID from search-station (e.g. odpt.Station:TokyoMetro.Ginza.Ginza)",
        ),
      line: z
        .string()
        .optional()
        .describe(
          "Railway line ID to filter by (e.g. odpt.Railway:TokyoMetro.Ginza)",
        ),
      direction: z
        .string()
        .optional()
        .describe(
          "Rail direction ID (e.g. odpt.RailDirection:TokyoMetro.Shibuya)",
        ),
      limit: z
        .number()
        .optional()
        .describe("Maximum number of departures to return (default: 5)"),
    },
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
  async (args) => handleGetDepartures(args),
);

// 3. get-service-alerts
server.registerTool(
  "get-service-alerts",
  {
    description:
      "Get current service alerts, delays, and disruptions for train lines. Shows status, cause, and estimated recovery time.",
    inputSchema: {
      line: z
        .string()
        .optional()
        .describe(
          "Railway line ID to filter by (e.g. odpt.Railway:TokyoMetro.Ginza)",
        ),
      operator: z
        .string()
        .optional()
        .describe(
          "Operator ID to filter by (e.g. odpt.Operator:TokyoMetro)",
        ),
    },
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
  async (args) => handleGetServiceAlerts(args),
);

// 4. get-fare
server.registerTool(
  "get-fare",
  {
    description:
      "Get fare between two stations. Returns ticket fare, IC card fare, and child fares. Only works for stations on the same operator's network.",
    inputSchema: {
      from_station: z
        .string()
        .describe(
          "Origin station ID (e.g. odpt.Station:TokyoMetro.Ginza.Ginza)",
        ),
      to_station: z
        .string()
        .describe(
          "Destination station ID (e.g. odpt.Station:TokyoMetro.Marunouchi.Tokyo)",
        ),
    },
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
  async (args) => handleGetFare(args),
);

// 5. get-station-info
server.registerTool(
  "get-station-info",
  {
    description:
      "Get detailed information about a station including multilingual names, location, connecting lines, and annual passenger data.",
    inputSchema: {
      station_id: z
        .string()
        .describe(
          "Station ID from search-station (e.g. odpt.Station:TokyoMetro.Ginza.Ginza)",
        ),
    },
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
  async (args) => handleGetStationInfo(args),
);

// 6. get-line-status
server.registerTool(
  "get-line-status",
  {
    description:
      "Get status overview of train lines. Shows which lines are running normally and which have disruptions. Can filter by specific line.",
    inputSchema: {
      line: z
        .string()
        .optional()
        .describe(
          "Railway line ID for specific line status (e.g. odpt.Railway:TokyoMetro.Ginza). Omit for all lines.",
        ),
    },
    annotations: {
      readOnlyHint: true,
      openWorldHint: true,
    },
  },
  async (args) => handleGetLineStatus(args),
);

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("tokyo-train-mcp server started on stdio");
}

main().catch((error) => {
  console.error("Fatal error:", error);
  process.exit(1);
});
