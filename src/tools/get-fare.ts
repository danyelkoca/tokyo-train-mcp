import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { fetchODPT } from "../data/api.js";
import { getStationById } from "../data/stations.js";
import type { RailwayFare } from "../types.js";

const FARE_CACHE_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

export async function handleGetFare(args: {
  from_station: string;
  to_station: string;
}): Promise<CallToolResult> {
  try {
    const fromStation = getStationById(args.from_station);
    const toStation = getStationById(args.to_station);
    const fromLabel = fromStation
      ? `${fromStation.nameJa} (${fromStation.nameEn})`
      : args.from_station;
    const toLabel = toStation
      ? `${toStation.nameJa} (${toStation.nameEn})`
      : args.to_station;

    const fares = await fetchODPT<RailwayFare>(
      "odpt:RailwayFare",
      {
        "odpt:fromStation": args.from_station,
        "odpt:toStation": args.to_station,
      },
      FARE_CACHE_MS,
    );

    if (fares.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: `No fare data found from ${fromLabel} to ${toLabel}. Fare data is only available between stations on the same operator's network.`,
          },
        ],
      };
    }

    const lines: string[] = [`Fare from ${fromLabel} to ${toLabel}:\n`];

    for (const fare of fares) {
      lines.push(`  Ticket fare: ${fare["odpt:ticketFare"]} yen`);
      if (fare["odpt:icCardFare"] != null) {
        lines.push(`  IC card fare: ${fare["odpt:icCardFare"]} yen`);
      }
      if (fare["odpt:childTicketFare"] != null) {
        lines.push(`  Child ticket fare: ${fare["odpt:childTicketFare"]} yen`);
      }
      if (fare["odpt:childIcCardFare"] != null) {
        lines.push(
          `  Child IC card fare: ${fare["odpt:childIcCardFare"]} yen`,
        );
      }
      lines.push(`  Operator: ${fare["odpt:operator"]}`);
    }

    return {
      content: [{ type: "text", text: lines.join("\n") }],
    };
  } catch (error) {
    return {
      content: [{ type: "text", text: `Error fetching fare: ${error}` }],
      isError: true,
    };
  }
}
