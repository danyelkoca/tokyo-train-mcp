import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { fetchODPT } from "../data/api.js";
import type { TrainInformation } from "../types.js";

const ALERT_CACHE_MS = 60 * 1000; // 60 seconds

export async function handleGetServiceAlerts(args: {
  line?: string;
  operator?: string;
}): Promise<CallToolResult> {
  try {
    const params: Record<string, string> = {};
    if (args.line) params["odpt:railway"] = args.line;
    if (args.operator) params["odpt:operator"] = args.operator;

    const alerts = await fetchODPT<TrainInformation>(
      "odpt:TrainInformation",
      Object.keys(params).length > 0 ? params : undefined,
      ALERT_CACHE_MS,
    );

    if (alerts.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: "No service alerts found. All monitored lines appear to be running normally.",
          },
        ],
      };
    }

    // Separate disruptions from normal service
    const disrupted: TrainInformation[] = [];
    const normal: TrainInformation[] = [];

    for (const alert of alerts) {
      const statusJa = alert["odpt:trainInformationStatus"]?.ja ?? "";
      const textJa = alert["odpt:trainInformationText"]?.ja ?? "";
      const isNormal =
        statusJa.includes("平常") ||
        textJa.includes("平常運転") ||
        textJa.includes("平常通り") ||
        textJa.includes("平常運行") ||
        textJa.includes("遅延はありません") ||
        (!statusJa && textJa.includes("運転しています"));
      if (isNormal) {
        normal.push(alert);
      } else {
        disrupted.push(alert);
      }
    }

    const lines: string[] = [];

    if (disrupted.length > 0) {
      lines.push(`=== DISRUPTIONS (${disrupted.length}) ===\n`);
      for (const alert of disrupted) {
        const railway = alert["odpt:railway"] ?? alert["odpt:operator"];
        const statusJa = alert["odpt:trainInformationStatus"]?.ja ?? "";
        const statusEn = alert["odpt:trainInformationStatus"]?.en ?? "";
        const textJa = alert["odpt:trainInformationText"]?.ja ?? "";
        const textEn = alert["odpt:trainInformationText"]?.en ?? "";
        const causeJa = alert["odpt:trainInformationCause"]?.ja ?? "";
        const resume = alert["odpt:resumeEstimate"] ?? "";

        lines.push(`Line: ${railway}`);
        if (statusJa || statusEn)
          lines.push(`  Status: ${statusJa}${statusEn ? ` (${statusEn})` : ""}`);
        if (textJa) lines.push(`  Detail: ${textJa}`);
        if (textEn) lines.push(`  Detail (EN): ${textEn}`);
        if (causeJa) lines.push(`  Cause: ${causeJa}`);
        if (resume) lines.push(`  Est. recovery: ${resume}`);
        lines.push("");
      }
    }

    if (normal.length > 0 && !args.line) {
      lines.push(
        `\n${normal.length} line(s) running normally.`,
      );
    }

    if (disrupted.length === 0) {
      lines.unshift("All monitored lines are running normally.\n");
    }

    return {
      content: [{ type: "text", text: lines.join("\n").trim() }],
    };
  } catch (error) {
    return {
      content: [
        { type: "text", text: `Error fetching service alerts: ${error}` },
      ],
      isError: true,
    };
  }
}
