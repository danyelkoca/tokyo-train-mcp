import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { fetchODPT } from "../data/api.js";
import { getStationById } from "../data/stations.js";
import type { StationTimetable, Train, TimetableEntry } from "../types.js";

const TIMETABLE_CACHE_MS = 24 * 60 * 60 * 1000; // 24 hours
const TRAIN_CACHE_MS = 30 * 1000; // 30 seconds

function getNowJST(): { hours: number; minutes: number; dayType: string } {
  const now = new Date();
  const jst = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Tokyo" }));
  const day = jst.getDay();
  let dayType = "odpt.Calendar:Weekday";
  if (day === 0) dayType = "odpt.Calendar:Holiday";
  else if (day === 6) dayType = "odpt.Calendar:SaturdayHoliday";
  return { hours: jst.getHours(), minutes: jst.getMinutes(), dayType };
}

function parseTime(timeStr: string): { hours: number; minutes: number } {
  const [h, m] = timeStr.split(":").map(Number);
  return { hours: h, minutes: m };
}

function timeToMinutes(h: number, m: number): number {
  return h * 60 + m;
}

export async function handleGetDepartures(args: {
  station_id: string;
  line?: string;
  direction?: string;
  limit?: number;
}): Promise<CallToolResult> {
  try {
    const station = getStationById(args.station_id);
    const stationLabel = station
      ? `${station.nameJa} (${station.nameEn})`
      : args.station_id;

    const params: Record<string, string> = {
      "odpt:station": args.station_id,
    };
    if (args.line) params["odpt:railway"] = args.line;
    if (args.direction) params["odpt:railDirection"] = args.direction;

    const timetables = await fetchODPT<StationTimetable>(
      "odpt:StationTimetable",
      params,
      TIMETABLE_CACHE_MS,
    );

    if (timetables.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: `No timetable data found for ${stationLabel}. Check the station ID and try specifying a line.`,
          },
        ],
      };
    }

    const { hours, minutes, dayType } = getNowJST();
    const nowMinutes = timeToMinutes(hours, minutes);
    const limit = args.limit ?? 5;

    // Try to get real-time delay data
    let delays = new Map<string, number>();
    try {
      const railway = timetables[0]["odpt:railway"];
      const trains = await fetchODPT<Train>(
        "odpt:Train",
        { "odpt:railway": railway },
        TRAIN_CACHE_MS,
      );
      for (const train of trains) {
        if (train["odpt:delay"] && train["odpt:delay"] > 0) {
          const key = train["odpt:trainNumber"];
          delays.set(key, Math.round(train["odpt:delay"] / 60));
        }
      }
    } catch {
      // Real-time data not available for all operators
    }

    const allDepartures: string[] = [];

    for (const tt of timetables) {
      // Prefer matching calendar type, but fall back to any available
      const calendarMatch =
        tt["odpt:calendar"] === dayType || !tt["odpt:calendar"];

      const entries = tt["odpt:stationTimetableObject"] ?? [];
      const direction = tt["odpt:railDirection"] ?? "unknown";
      const railway = tt["odpt:railway"];

      const upcoming: TimetableEntry[] = [];
      for (const entry of entries) {
        const t = parseTime(entry["odpt:departureTime"]);
        const entryMinutes = timeToMinutes(t.hours, t.minutes);
        // Include trains after now (handle after-midnight with hours > 24)
        if (entryMinutes >= nowMinutes) {
          upcoming.push(entry);
        }
        if (upcoming.length >= limit) break;
      }

      for (const entry of upcoming) {
        const dest = entry["odpt:destinationStation"]?.[0] ?? "unknown";
        const trainType = entry["odpt:trainType"] ?? "";
        const isLast = entry["odpt:isLast"] ? " [LAST TRAIN]" : "";

        let line = `  ${entry["odpt:departureTime"]} -> ${dest}`;
        if (trainType) line += ` (${trainType})`;
        line += isLast;

        allDepartures.push(line);
      }

      if (upcoming.length > 0) {
        const header = `\n${railway} ${direction}${calendarMatch ? "" : " (different schedule)"}:`;
        allDepartures.unshift(header);
      }
    }

    if (allDepartures.length === 0) {
      return {
        content: [
          {
            type: "text",
            text: `No upcoming departures found for ${stationLabel}. Service may have ended for today.`,
          },
        ],
      };
    }

    const delayNote =
      delays.size > 0
        ? `\n\nDelays detected on the line: ${[...delays.entries()].map(([k, v]) => `Train ${k}: ~${v} min`).join(", ")}`
        : "";

    const nowStr = `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
    return {
      content: [
        {
          type: "text",
          text: `Departures from ${stationLabel} (as of ${nowStr} JST):\n${allDepartures.join("\n")}${delayNote}`,
        },
      ],
    };
  } catch (error) {
    return {
      content: [{ type: "text", text: `Error fetching departures: ${error}` }],
      isError: true,
    };
  }
}
