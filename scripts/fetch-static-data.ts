import { writeFileSync, mkdirSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const DATA_DIR = resolve(__dirname, "../data");
const BASE_URL = "https://api.odpt.org/api/v4/";

const API_KEY = process.env.ODPT_API_KEY;
if (!API_KEY) {
  console.error("Error: ODPT_API_KEY environment variable is not set");
  process.exit(1);
}

async function fetchDump<T>(resource: string): Promise<T[]> {
  const url = `${BASE_URL}${resource}.json?acl:consumerKey=${API_KEY}`;
  console.error(`Fetching ${resource}...`);
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed to fetch ${resource}: ${res.status} ${res.statusText}`);
  }
  return res.json() as Promise<T[]>;
}

async function main() {
  mkdirSync(DATA_DIR, { recursive: true });

  // Fetch stations
  const stations = await fetchDump("odpt:Station");
  const stationsPath = resolve(DATA_DIR, "stations.json");
  writeFileSync(stationsPath, JSON.stringify(stations, null, 2));
  console.error(`Wrote ${stations.length} stations to ${stationsPath}`);

  // Fetch railways
  const railways = await fetchDump("odpt:Railway");
  const railwaysPath = resolve(DATA_DIR, "railways.json");
  writeFileSync(railwaysPath, JSON.stringify(railways, null, 2));
  console.error(`Wrote ${railways.length} railways to ${railwaysPath}`);

  console.error("Done!");
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});
