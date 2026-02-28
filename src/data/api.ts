import { cacheGet, cacheSet } from "./cache.js";

const DEFAULT_API_URL = "https://tokyo-train-api.danyelkoca.workers.dev";

function getBaseUrl(): string {
  return process.env.TOKYO_TRAIN_API_URL || DEFAULT_API_URL;
}

// Map ODPT resource types to worker endpoint paths + param remapping
const RESOURCE_MAP: Record<string, { path: string; paramMap: Record<string, string> }> = {
  "odpt:StationTimetable": {
    path: "/timetables",
    paramMap: { "odpt:station": "station", "odpt:railway": "railway", "odpt:railDirection": "direction" },
  },
  "odpt:Train": {
    path: "/trains",
    paramMap: { "odpt:railway": "railway" },
  },
  "odpt:TrainInformation": {
    path: "/alerts",
    paramMap: { "odpt:railway": "railway", "odpt:operator": "operator" },
  },
  "odpt:RailwayFare": {
    path: "/fares",
    paramMap: { "odpt:fromStation": "from", "odpt:toStation": "to" },
  },
  "odpt:Station": {
    path: "/stations",
    paramMap: { "owl:sameAs": "id" },
  },
  "odpt:PassengerSurvey": {
    path: "/passenger-survey",
    paramMap: { "owl:sameAs": "id" },
  },
  "odpt:Railway": {
    path: "/railways",
    paramMap: { "owl:sameAs": "id" },
  },
};

export async function fetchODPT<T>(
  resourceType: string,
  params?: Record<string, string>,
  cacheTtlMs?: number,
): Promise<T[]> {
  const mapping = RESOURCE_MAP[resourceType];
  if (!mapping) {
    throw new Error(`Unknown resource type: ${resourceType}`);
  }

  const baseUrl = getBaseUrl();
  const url = new URL(`${baseUrl}${mapping.path}`);

  if (params) {
    for (const [odptKey, value] of Object.entries(params)) {
      const workerKey = mapping.paramMap[odptKey];
      if (workerKey) {
        url.searchParams.set(workerKey, value);
      }
    }
  }

  const cacheKey = url.toString();

  if (cacheTtlMs) {
    const cached = cacheGet<T[]>(cacheKey);
    if (cached) {
      return cached;
    }
  }

  console.error(`[api] GET ${mapping.path} ${params ? JSON.stringify(params) : ""}`);

  const response = await fetch(url.toString());

  if (!response.ok) {
    const text = await response.text().catch(() => "");
    throw new Error(`API error ${response.status}: ${text}`);
  }

  const data = (await response.json()) as T[];

  if (cacheTtlMs) {
    cacheSet(cacheKey, data, cacheTtlMs);
  }

  return data;
}
