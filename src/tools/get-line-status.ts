import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { fetchODPT } from "../data/api.js";
import type { TrainInformation, Railway } from "../types.js";

const ALERT_CACHE_MS = 60 * 1000; // 60 seconds
const RAILWAY_CACHE_MS = 24 * 60 * 60 * 1000; // 24 hours

export async function handleGetLineStatus(args: {
  line?: string;
}): Promise<CallToolResult> {
  try {
    const alertParams: Record<string, string> = {};
    if (args.line) alertParams["odpt:railway"] = args.line;

    const alerts = await fetchODPT<TrainInformation>(
      "odpt:TrainInformation",
      Object.keys(alertParams).length > 0 ? alertParams : undefined,
      ALERT_CACHE_MS,
    );

    // If specific line requested, also get railway info
    let railwayInfo: Railway | undefined;
    if (args.line) {
      try {
        const railways = await fetchODPT<Railway>(
          "odpt:Railway",
          { "owl:sameAs": args.line },
          RAILWAY_CACHE_MS,
        );
        if (railways.length > 0) railwayInfo = railways[0];
      } catch {
        // Railway info not critical
      }
    }

    if (alerts.length === 0 && !railwayInfo) {
      return {
        content: [
          {
            type: "text",
            text: args.line
              ? `No status information found for ${args.line}.`
              : "No train information data available.",
          },
        ],
      };
    }

    const lines: string[] = [];

    if (railwayInfo) {
      const title = railwayInfo["odpt:railwayTitle"];
      const nameJa = title?.ja ?? railwayInfo["dc:title"];
      const nameEn = title?.en ?? "";
      lines.push(`Line: ${nameJa}${nameEn ? ` (${nameEn})` : ""}`);
      lines.push(`Operator: ${railwayInfo["odpt:operator"]}`);
      if (railwayInfo["odpt:color"])
        lines.push(`Color: ${railwayInfo["odpt:color"]}`);
      lines.push(
        `Stations: ${railwayInfo["odpt:stationOrder"]?.length ?? "unknown"}`,
      );
      lines.push("");
    }

    // Group by status
    const statusMap = new Map<
      string,
      { railway: string; text: string; textEn: string }[]
    >();

    for (const alert of alerts) {
      const railway = alert["odpt:railway"] ?? alert["odpt:operator"];
      const statusJa = alert["odpt:trainInformationStatus"]?.ja ?? "";
      const textJa = alert["odpt:trainInformationText"]?.ja ?? "";
      const textEn = alert["odpt:trainInformationText"]?.en ?? "";

      const isNormal =
        statusJa.includes("平常") ||
        textJa.includes("平常運転") ||
        textJa.includes("平常通り") ||
        textJa.includes("平常運行") ||
        textJa.includes("遅延はありません") ||
        (!statusJa && textJa.includes("運転しています"));

      const status = isNormal ? "Normal" : statusJa || "Disrupted";

      if (!statusMap.has(status)) statusMap.set(status, []);
      statusMap.get(status)!.push({ railway, text: textJa, textEn });
    }

    for (const [status, entries] of statusMap) {
      lines.push(`--- ${status} (${entries.length} line(s)) ---`);
      for (const entry of entries) {
        let line = `  ${entry.railway}`;
        if (status !== "Normal" && entry.text) {
          line += `: ${entry.text}`;
        }
        lines.push(line);
      }
      lines.push("");
    }

    return {
      content: [{ type: "text", text: lines.join("\n").trim() }],
    };
  } catch (error) {
    return {
      content: [
        { type: "text", text: `Error fetching line status: ${error}` },
      ],
      isError: true,
    };
  }
}
