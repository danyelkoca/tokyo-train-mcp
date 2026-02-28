import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { searchStations } from "../data/stations.js";

export async function handleSearchStation(args: {
  query: string;
}): Promise<CallToolResult> {
  try {
    const results = searchStations(args.query);

    if (results.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: `No stations found matching "${args.query}". Try a different spelling or use Japanese/English name.`,
          },
        ],
      };
    }

    const lines = results.map((r, i) => {
      const s = r.station;
      const parts = [
        `${i + 1}. ${s.nameJa} (${s.nameEn || "N/A"})`,
        `   ID: ${s.id}`,
        `   Line: ${s.railway}`,
        `   Operator: ${s.operator}`,
      ];
      if (s.lat && s.lng) {
        parts.push(`   Location: ${s.lat}, ${s.lng}`);
      }
      if (s.connectingRailways.length > 0) {
        parts.push(`   Connecting lines: ${s.connectingRailways.join(", ")}`);
      }
      return parts.join("\n");
    });

    return {
      content: [
        {
          type: "text",
          text: `Found ${results.length} station(s) matching "${args.query}":\n\n${lines.join("\n\n")}`,
        },
      ],
    };
  } catch (error) {
    return {
      content: [{ type: "text", text: `Error searching stations: ${error}` }],
      isError: true,
    };
  }
}
