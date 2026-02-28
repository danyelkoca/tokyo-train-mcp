import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import type { Station, StationIndexEntry, StationMatch } from "../types.js";

const __dirname = dirname(fileURLToPath(import.meta.url));

let index: StationIndexEntry[] | null = null;

function loadIndex(): StationIndexEntry[] {
  if (index) return index;

  const dataPath = resolve(__dirname, "../../data/stations.json");
  const raw = JSON.parse(readFileSync(dataPath, "utf-8")) as Station[];

  index = raw.map((s) => ({
    id: s["owl:sameAs"],
    nameJa: s["odpt:stationTitle"]?.ja ?? s["dc:title"] ?? "",
    nameEn: s["odpt:stationTitle"]?.en ?? "",
    nameHiragana: s["odpt:stationTitle"]?.["ja-Hrkt"] ?? "",
    railway: s["odpt:railway"],
    operator: s["odpt:operator"],
    lat: s["geo:lat"],
    lng: s["geo:long"],
    connectingRailways: s["odpt:connectingRailway"] ?? [],
  }));

  return index;
}

// Strip common suffixes for better matching
function normalize(s: string): string {
  return s
    .toLowerCase()
    .trim()
    .replace(/\s+station$/i, "")
    .replace(/駅$/, "")
    .replace(/\s+/g, "");
}

// Simple Levenshtein distance
function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  const dp: number[][] = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0) as number[]);
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;

  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      dp[i][j] = a[i - 1] === b[j - 1]
        ? dp[i - 1][j - 1]
        : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1]);
    }
  }
  return dp[m][n];
}

function scoreMatch(query: string, entry: StationIndexEntry): number {
  const q = normalize(query);
  const candidates = [
    normalize(entry.nameEn),
    normalize(entry.nameJa),
    normalize(entry.nameHiragana),
  ].filter(Boolean);

  let bestScore = 0;

  for (const candidate of candidates) {
    if (!candidate) continue;

    // Exact match
    if (candidate === q) {
      bestScore = Math.max(bestScore, 100);
      continue;
    }

    // Starts with query
    if (candidate.startsWith(q)) {
      bestScore = Math.max(bestScore, 80);
      continue;
    }

    // Contains query
    if (candidate.includes(q)) {
      bestScore = Math.max(bestScore, 60);
      continue;
    }

    // Query contains candidate (user typed more than station name)
    if (q.includes(candidate)) {
      bestScore = Math.max(bestScore, 50);
      continue;
    }

    // Levenshtein for typo tolerance (only for short-ish strings)
    if (q.length <= 20 && candidate.length <= 30) {
      const dist = levenshtein(q, candidate);
      const maxLen = Math.max(q.length, candidate.length);
      const similarity = 1 - dist / maxLen;
      if (similarity > 0.5) {
        bestScore = Math.max(bestScore, Math.round(similarity * 40));
      }
    }
  }

  return bestScore;
}

export function searchStations(query: string, limit = 5): StationMatch[] {
  const entries = loadIndex();

  const scored: StationMatch[] = [];
  for (const entry of entries) {
    const score = scoreMatch(query, entry);
    if (score > 0) {
      scored.push({ station: entry, score });
    }
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

export function getStationById(stationId: string): StationIndexEntry | undefined {
  const entries = loadIndex();
  return entries.find((e) => e.id === stationId);
}

export function resetIndex(): void {
  index = null;
}
