# Claude Instructions for tokyo-train-mcp

## What This Is

TypeScript MCP server exposing Japan transit data (ODPT API) via stdio transport.
Lets Claude Desktop users query real-time train departures, delays, fares, and station info.

## Core Principles

- **Ultrathink always.** Every action requires deep, thorough thinking. No hasty, stupid actions.
- **Validate before proposing.** Never give unchecked or unvalidated plans. Check and validate all hypotheses first.
- **Keep it simple.** No overkill, no bloat. Concise, simple, effective solutions only.
- **Never create what exists.** Always search the codebase first. Copy and adapt from existing files.
- **When in doubt, ask.** Never make stupid assumptions. If unclear, ask the user before proceeding.

## Production Safety

- **NEVER write to stdout** except via MCP protocol — use `console.error` for all logging. Writing to stdout corrupts the JSON-RPC stdio transport.
- **NEVER commit API keys.** `ODPT_API_KEY` comes from env vars only.
- **NEVER `npm publish` without explicit user request.**
- **NEVER force push.**

## Research Requirements

- Always search the web before giving solutions
- Read the latest MCP SDK docs and best practices (current date: February 2026)
- Read the ODPT API docs at https://sophie-app.github.io/odpt-openapi/
- Never rely solely on internal knowledge

## Architecture

- `src/index.ts` — server entry point, stdio transport, tool registration
- `src/tools/` — one file per MCP tool (6 tools)
- `src/data/api.ts` — API client calling CF Worker proxy (no API key needed)
- `src/data/stations.ts` — station search index with JP/EN fuzzy matching
- `src/data/cache.ts` — in-memory cache with TTL
- `src/types.ts` — shared TypeScript types
- `data/*.json` — pre-fetched static data (stations, railways) bundled with package
- `worker/` — Cloudflare Worker API proxy (caches ODPT data, holds API key)
- `scripts/` — data fetching scripts
- `__tests__/` — vitest tests with mocked API fixtures

## Commands

- `npm run build` — compile TypeScript to dist/
- `npm run dev` — watch mode
- `npm test` — vitest test suite
- `npm run fetch-data` — refresh cached station/railway data from ODPT
- `npx @modelcontextprotocol/inspector` — visual MCP testing tool

## Cloudflare Worker (worker/)

The CF Worker at `https://tokyo-train-api.danyelkoca.workers.dev` proxies ODPT API calls with KV caching. Users never need an API key.

- **Deploy:** `cd worker && npx wrangler deploy`
- **Local dev:** `cd worker && npx wrangler dev`
- **Set secret:** `cd worker && echo "KEY" | npx wrangler secret put ODPT_API_KEY`
- **KV namespace:** `CACHE` (ID: `883111459d074b1c9e43c89cdefabe8c`)
- **Config:** `worker/wrangler.jsonc`
- **Endpoints:** `/timetables`, `/trains`, `/alerts`, `/fares`, `/stations`, `/passenger-survey`, `/railways`
- **Cache TTLs:** real-time 30-60s, static 24h, fares 7d

## Code Conventions

- TypeScript strict mode, ES modules, `.js` extensions in imports
- Tool names: lowercase with hyphens (e.g., `search-station`, `get-departures`)
- All tool parameter schemas use Zod with `.describe()` on every field
- All tools have `readOnlyHint: true` and `openWorldHint: true` annotations
- Return `isError: true` on failures, never throw from tool handlers
- Station names always include both Japanese and English in responses
- Times in JST (Asia/Tokyo), 24-hour format
- Cache strategy: static data = bundled JSON, real-time data = 30-60s TTL

## Adding a New Tool

1. Create handler in `src/tools/new-tool.ts`
2. Export typed handler function
3. Register in `src/index.ts` with Zod input schema + annotations
4. Add tests in `__tests__/` with mocked API fixtures
5. Update README tool list

## Known ODPT API Quirks

- JR East omits fields; Seibu uses explicit `null` — handle both
- `TrainInformation` behavior differs by operator: JR East only during disruptions, Tokyo Metro always, Toei only during normal
- DateTime formats vary by operator — normalize on ingestion
- Station IDs can be inconsistent across data types for same physical station
- Typo in spec: `odpt:calender` (not calendar) in FlightSchedule

## Dependencies (keep minimal)

- `@modelcontextprotocol/sdk` — MCP server framework
- `zod` — input validation
- No other runtime dependencies. Fuzzy matching implemented in ~20 lines, no library needed.

## Clean Code

- Never leave legacy code behind
- Never add unnecessary fallbacks
- No emojis anywhere in code
- Follow existing patterns — copy-paste from similar tools, then adapt
