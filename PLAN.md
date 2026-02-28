# tokyo-train-mcp — Implementation Plan

MCP server giving Claude Desktop users access to Tokyo/Japan real-time train data.
Claude currently hallucinates every Japanese train schedule — this fixes that.

**Audience:** 40M daily train riders + 42.7M tourists/year. Zero Japan transit MCP servers exist.

---

## Data Source: ODPT API

- **Base URL:** `https://api.odpt.org/api/v4/`
- **Auth:** Query parameter `acl:consumerKey=YOUR_KEY` (account registered, pending approval ~2 business days)
- **Coverage:** 124 operators, 331 datasets — Tokyo Metro, Toei, JR East, Tobu, Seibu, Keio, Odakyu, Tokyu, Keikyu, Keisei, Yurikamome, Tsukuba Express, Tama Monorail, plus buses and airlines
- **Bilingual:** Station names in up to 6 languages: `{ "ja": "銀座", "en": "Ginza", "ko": "긴자", "zh-Hans": "银座", "zh-Hant": "銀座", "ja-Hrkt": "ぎんざ" }`
- **License:** Commercial use allowed (2021 revision). Must attribute to ODPT. Cannot redistribute raw data.
- **OpenAPI spec:** https://sophie-app.github.io/odpt-openapi/

### Resource Types We Use

| Resource | Description | Real-time? |
|----------|-------------|------------|
| `odpt:Station` | All stations with lat/lng, lines, multilingual names | Static |
| `odpt:Railway` | All rail lines with station order, color | Static |
| `odpt:StationTimetable` | Departure schedules per station per direction | Static |
| `odpt:RailwayFare` | Fare between any two stations | Static |
| `odpt:Train` | Real-time train positions, delay in seconds | Real-time |
| `odpt:TrainInformation` | Service alerts, delays, suspensions | Real-time |
| `odpt:TrainType` | Express, local, rapid, etc. | Static |
| `odpt:RailDirection` | Direction labels (e.g., "Toward Shibuya") | Static |
| `odpt:PassengerSurvey` | Annual ridership by station | Static |

### Example API Calls

```
# All Tokyo Metro stations
GET /odpt:Station?odpt:operator=odpt.Operator:TokyoMetro&acl:consumerKey=KEY

# Station timetable (Ginza, toward Shibuya)
GET /odpt:StationTimetable?odpt:station=odpt.Station:TokyoMetro.Ginza.Ginza&odpt:railDirection=odpt.RailDirection:TokyoMetro.Shibuya&acl:consumerKey=KEY

# Real-time trains on Ginza Line
GET /odpt:Train?odpt:railway=odpt.Railway:TokyoMetro.Ginza&acl:consumerKey=KEY

# Fare Ginza → Tokyo
GET /odpt:RailwayFare?odpt:fromStation=odpt.Station:TokyoMetro.Ginza.Ginza&odpt:toStation=odpt.Station:TokyoMetro.Marunouchi.Tokyo&acl:consumerKey=KEY

# All current service alerts
GET /odpt:TrainInformation?acl:consumerKey=KEY

# Full data dump (all stations)
GET /odpt:Station.json?acl:consumerKey=KEY
```

### Known Pain Points

1. JR East omits fields; Seibu uses explicit `null` — handle both
2. `TrainInformation` behavior differs: JR East only during disruptions, Tokyo Metro always, Toei only during normal
3. DateTime formats vary by operator
4. Station IDs sometimes inconsistent across data types for same physical station
5. `odpt:connectingRailway` on stations tells you transfer points

---

## MCP Tools (6)

### 1. `search_station`
- **Input:** `{ query: string }`
- **Purpose:** Fuzzy search stations by name in any language
- **Logic:** Match against pre-cached station index (JP, EN, romanized, hiragana). Levenshtein + substring matching.
- **Output:** Top 5 matches: name (JP/EN), lines served, lat/lng, station ID
- **Why first:** Claude resolves natural language to station IDs before calling other tools

### 2. `get_departures`
- **Input:** `{ station_id: string, line?: string, direction?: string, limit?: number }`
- **Purpose:** Next departures from a station
- **Logic:** `odpt:StationTimetable` filtered by current time (JST) + cross-reference `odpt:Train` for delay
- **Output:** `[{ time, destination, line, train_type, delay_minutes }]`

### 3. `get_service_alerts`
- **Input:** `{ line?: string, operator?: string }`
- **Purpose:** Current delays, suspensions, incidents
- **Logic:** `odpt:TrainInformation` normalized across operators
- **Output:** `[{ line, status, cause, detail, recovery_estimate }]`

### 4. `get_fare`
- **Input:** `{ from_station: string, to_station: string }`
- **Purpose:** Fare between two stations
- **Logic:** `odpt:RailwayFare` endpoint (same-operator only; cross-operator noted as limitation)
- **Output:** `{ fare_yen, ic_card_fare_yen, child_fare_yen }`

### 5. `get_station_info`
- **Input:** `{ station_id: string }`
- **Purpose:** Detailed station info
- **Logic:** Station data + connecting railways + passenger survey
- **Output:** `{ name_ja, name_en, lines, connecting_lines, lat, lng, annual_passengers }`

### 6. `get_line_status`
- **Input:** `{ line?: string }`
- **Purpose:** Overview of all lines or specific line
- **Logic:** `odpt:TrainInformation` aggregated
- **Output:** `[{ line_name, operator, status, stations_count }]`

### NOT building (v1 scope cut)
- **Route planning** — ODPT has no route endpoint. Dijkstra on timetable graph = 2+ weeks. Defer to v2. Claude can piece together routes using departures + transfers.
- **Bus data** — Defer to v2
- **Aviation data** — Defer to v2

---

## Architecture

```
tokyo-train-mcp/
  package.json
  tsconfig.json
  vitest.config.ts
  CLAUDE.md
  README.md
  LICENSE (MIT)
  manifest.json            # MCPB distribution
  src/
    index.ts               # Server entry (stdio transport)
    tools/
      search-station.ts
      get-departures.ts
      get-service-alerts.ts
      get-fare.ts
      get-station-info.ts
      get-line-status.ts
    data/
      api.ts               # ODPT API client (fetch + caching)
      stations.ts          # Station search index + fuzzy matching
      cache.ts             # In-memory cache with TTL
    types.ts
  scripts/
    fetch-static-data.ts   # Downloads station/railway data → data/*.json
  data/
    stations.json          # Pre-cached (~3,000 stations)
    railways.json          # Pre-cached railway lines
  __tests__/
    search-station.test.ts
    get-departures.test.ts
    api.test.ts
```

### Caching Strategy

| Data Type | Cache | Rationale |
|-----------|-------|-----------|
| Stations, Railways, Directions | Bundled JSON files | Static, rarely changes |
| Station Timetables | 24h in-memory | Changes with schedule revisions |
| Real-time Trains | 30s TTL | Positions update frequently |
| Service Alerts | 60s TTL | Status changes in minutes |
| Fares | 7d in-memory | Changes with fare revisions |

### Dependencies

```json
{
  "dependencies": {
    "@modelcontextprotocol/sdk": "^1.27.0",
    "zod": "^3.25.0"
  },
  "devDependencies": {
    "@types/node": "^22",
    "typescript": "^5.8.2",
    "vitest": "^2.1.8",
    "shx": "^0.3.4"
  }
}
```

---

## Step-by-Step Implementation

### Phase 1: Project Setup (Day 1 morning)

- [ ] **1.1** `npm init -y` and configure package.json:
  ```json
  {
    "name": "tokyo-train-mcp",
    "version": "1.0.0",
    "description": "MCP server for Tokyo/Japan real-time train data",
    "type": "module",
    "bin": { "tokyo-train-mcp": "dist/index.js" },
    "files": ["dist", "data"],
    "scripts": {
      "build": "tsc && shx chmod +x dist/index.js",
      "dev": "tsc --watch",
      "test": "vitest run",
      "fetch-data": "npx tsx scripts/fetch-static-data.ts"
    }
  }
  ```
- [ ] **1.2** `npm install @modelcontextprotocol/sdk zod`
- [ ] **1.3** `npm install -D typescript @types/node vitest shx`
- [ ] **1.4** Create tsconfig.json: target ES2022, module Node16, strict true, outDir dist, rootDir src
- [ ] **1.5** Create all directories: `src/tools/`, `src/data/`, `scripts/`, `data/`, `__tests__/`
- [ ] **1.6** Write CLAUDE.md
- [ ] **1.7** Write `src/types.ts` — TypeScript interfaces for all ODPT resource types

### Phase 2: Data Layer (Day 1 afternoon + Day 2 morning)

- [ ] **2.1** Build ODPT API client (`src/data/api.ts`)
  - `fetchODPT<T>(resourceType, params?)` with API key from `ODPT_API_KEY` env var
  - Error handling: network failure, 401, 404, empty
  - All logging to stderr (NEVER stdout — stdio transport)

- [ ] **2.2** Build cache layer (`src/data/cache.ts`)
  - In-memory Map with TTL. `get<T>(key)`, `set<T>(key, value, ttlMs)`
  - Zero dependencies

- [ ] **2.3** Build static data fetcher (`scripts/fetch-static-data.ts`)
  - Download all stations → `data/stations.json`
  - Download all railways → `data/railways.json`
  - Download rail directions + train types
  - Run once to populate, bundle JSON files in npm package

- [ ] **2.4** Build station search index (`src/data/stations.ts`)
  - Load stations.json at startup
  - Index: name_ja + name_en + hiragana + normalized romanization
  - Fuzzy matching: Levenshtein for typos, substring for partial
  - Strip "Station"/"駅" suffixes
  - Return `StationMatch[]` with relevance score

### Phase 3: MCP Tools (Day 2 afternoon + Day 3)

- [ ] **3.1** `search_station` — Zod schema, station index lookup, top 5 results
- [ ] **3.2** `get_departures` — StationTimetable + current time (JST) + Train delay cross-ref
- [ ] **3.3** `get_service_alerts` — TrainInformation, normalize across operators
- [ ] **3.4** `get_fare` — RailwayFare endpoint, handle same-operator
- [ ] **3.5** `get_station_info` — Station + connecting railways + passenger survey
- [ ] **3.6** `get_line_status` — TrainInformation aggregated overview
- [ ] **3.7** Wire all into `src/index.ts`:
  - McpServer + StdioServerTransport
  - Register all 6 tools with Zod schemas
  - Annotations: `readOnlyHint: true`, `openWorldHint: true` on all tools
  - `#!/usr/bin/env node` shebang

### Phase 4: Testing (Day 4)

- [ ] **4.1** Save real ODPT API responses as JSON fixtures in `__tests__/fixtures/`
- [ ] **4.2** Unit tests: mock API client, test each tool handler
  - Station search: exact, partial, romanized, Japanese, hiragana, no match
  - Departures: normal schedule, end of service, holidays
  - Alerts: normal, delay, suspension, empty
- [ ] **4.3** Integration test with `InMemoryTransport`:
  ```typescript
  const [client, server] = InMemoryTransport.createLinkedPair();
  // connect, call tools, verify responses
  ```
- [ ] **4.4** Manual: `ODPT_API_KEY=key npx @modelcontextprotocol/inspector@latest`
- [ ] **4.5** Claude Desktop test:
  ```json
  {
    "mcpServers": {
      "tokyo-train": {
        "command": "node",
        "args": ["/path/to/dist/index.js"],
        "env": { "ODPT_API_KEY": "your_key" }
      }
    }
  }
  ```
  Test queries: "Next train from Shinjuku?" "Any delays?" "How much from Shibuya to Tokyo?"

### Phase 5: Documentation & Distribution (Day 5)

- [ ] **5.1** Write README.md:
  - One-line description
  - Tool list with all parameters
  - Install instructions: Claude Desktop + Claude Code
  - Demo GIF
  - Env var table (`ODPT_API_KEY`)
  - Attribution: "Data provided by ODPT (Association for Open Data of Public Transportation)"
  - Development instructions
  - MIT license

- [ ] **5.2** Record demo GIF in Claude Desktop:
  1. "I'm at Shinjuku, need to get to Odaiba by 3pm"
  2. Claude calls search_station → get_departures → get_fare
  3. Returns real route with times and fare

- [ ] **5.3** npm account (npmjs.com/signup, enable 2FA)

- [ ] **5.4** `npm publish --access public` → verify `npx -y tokyo-train-mcp`

- [ ] **5.5** Create MCPB bundle:
  ```bash
  npm install -g @anthropic-ai/mcpb
  mcpb init
  mcpb pack
  ```
  Upload .mcpb to GitHub Releases

- [ ] **5.6** Submit to directories:
  | Directory | Method |
  |-----------|--------|
  | GitHub | Push repo, topics: mcp, japan, train, transit, tokyo |
  | npm | `npm publish --access public` |
  | MCP Registry | `npx @anthropic-ai/mcp-publisher@latest` |
  | Anthropic Extensions | Google Form |
  | Smithery | smithery.yaml + submit |
  | awesome-mcp-servers | PR |
  | mcp.so | Web form |
  | PulseMCP | Web form |
  | Glama | Web form |

- [ ] **5.7** Launch: Twitter/X thread + Reddit (r/ClaudeAI, r/japanlife, r/Tokyo, r/JapanTravel) + Hacker News

### Phase 6: MCPB Review Prep

- [ ] All tools have `readOnlyHint: true`
- [ ] README has 3+ working examples
- [ ] manifest.json has privacy policy URL
- [ ] Tool descriptions are clear and specific

---

## Verification

1. `npm test` passes all unit + integration tests
2. MCP Inspector shows all 6 tools, each callable with test params
3. Claude Desktop conversation successfully answers:
   - "When's the next train from Shinjuku?" (search_station + get_departures)
   - "Are there any train delays?" (get_service_alerts)
   - "How much from Shibuya to Ginza?" (get_fare)
   - "Tell me about Tokyo Station" (get_station_info)
4. `npx -y tokyo-train-mcp` runs without errors (after npm publish)
5. MCPB bundle installs with one click in Claude Desktop
