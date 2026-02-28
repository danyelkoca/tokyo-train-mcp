import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { fetchODPT } from "../data/api.js";
import { getStationById } from "../data/stations.js";
import type { Station, PassengerSurvey } from "../types.js";

const STATION_CACHE_MS = 24 * 60 * 60 * 1000; // 24 hours

export async function handleGetStationInfo(args: {
  station_id: string;
}): Promise<CallToolResult> {
  try {
    const indexEntry = getStationById(args.station_id);
    const stationLabel = indexEntry
      ? `${indexEntry.nameJa} (${indexEntry.nameEn})`
      : args.station_id;

    const stations = await fetchODPT<Station>(
      "odpt:Station",
      { "owl:sameAs": args.station_id },
      STATION_CACHE_MS,
    );

    if (stations.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: `Station not found: ${args.station_id}. Use search-station to find the correct ID.`,
          },
        ],
      };
    }

    const station = stations[0];
    const lines: string[] = [`Station: ${stationLabel}\n`];

    const title = station["odpt:stationTitle"];
    if (title) {
      const names = Object.entries(title)
        .map(([lang, name]) => `  ${lang}: ${name}`)
        .join("\n");
      lines.push(`Names:\n${names}`);
    }

    lines.push(`Operator: ${station["odpt:operator"]}`);
    lines.push(`Railway: ${station["odpt:railway"]}`);

    if (station["odpt:stationCode"]) {
      lines.push(`Station code: ${station["odpt:stationCode"]}`);
    }

    if (station["geo:lat"] != null && station["geo:long"] != null) {
      lines.push(`Location: ${station["geo:lat"]}, ${station["geo:long"]}`);
    }

    if (
      station["odpt:connectingRailway"] &&
      station["odpt:connectingRailway"].length > 0
    ) {
      lines.push(
        `Connecting lines:\n${station["odpt:connectingRailway"].map((r) => `  - ${r}`).join("\n")}`,
      );
    }

    // Try to fetch passenger survey data
    if (
      station["odpt:passengerSurvey"] &&
      station["odpt:passengerSurvey"].length > 0
    ) {
      try {
        const surveyId = station["odpt:passengerSurvey"][0];
        const surveys = await fetchODPT<PassengerSurvey>(
          "odpt:PassengerSurvey",
          { "owl:sameAs": surveyId },
          STATION_CACHE_MS,
        );
        if (surveys.length > 0) {
          const survey = surveys[0];
          lines.push(
            `Annual passengers (${survey["odpt:surveyYear"]}): ${survey["odpt:passengerJourneys"].toLocaleString()}`,
          );
        }
      } catch {
        // Passenger survey not available for all stations
      }
    }

    return {
      content: [{ type: "text", text: lines.join("\n") }],
    };
  } catch (error) {
    return {
      content: [
        { type: "text", text: `Error fetching station info: ${error}` },
      ],
      isError: true,
    };
  }
}
