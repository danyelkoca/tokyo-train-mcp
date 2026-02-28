# tokyo-train-mcp

MCP server for Tokyo/Japan real-time train data via the [ODPT API](https://developer.odpt.org/).

Query train departures, delays, fares, and station info directly from Claude Desktop or any MCP client.

No API key needed — data is served through a Cloudflare Worker proxy.

## Tools

| Tool | Description |
|------|-------------|
| `search-station` | Fuzzy search stations by name (Japanese/English/romanized) |
| `get-departures` | Next departures from a station with real-time delay info |
| `get-service-alerts` | Current delays, suspensions, and incidents |
| `get-fare` | Fare between two stations (ticket + IC card) |
| `get-station-info` | Station details: location, connecting lines, ridership |
| `get-line-status` | Overview of line statuses with disruption details |

## Setup

### 1. Install

```bash
npm install -g tokyo-train-mcp
```

Or clone and build:

```bash
git clone https://github.com/your-username/tokyo-train-mcp.git
cd tokyo-train-mcp
npm install
npm run build
```

### 2. Configure Claude Desktop

Add to `~/Library/Application Support/Claude/claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "tokyo-train": {
      "command": "node",
      "args": ["/path/to/tokyo-train-mcp/dist/index.js"]
    }
  }
}
```

That's it. No API key required.

## Development

```bash
npm run dev      # Watch mode
npm test         # Run tests
npm run build    # Compile TypeScript
```

Test with MCP Inspector:

```bash
npx @modelcontextprotocol/inspector
```

### Self-hosting the API

By default, the MCP server calls `https://tokyo-train-api.danyelkoca.workers.dev`. To use your own ODPT API key or self-host the proxy:

```json
{
  "env": {
    "TOKYO_TRAIN_API_URL": "https://your-worker.workers.dev"
  }
}
```

The Cloudflare Worker source is in `worker/`. Deploy with:

```bash
cd worker
npx wrangler secret put ODPT_API_KEY
npx wrangler deploy
```

## Coverage

- Tokyo Metro, Toei, Sotetsu, Tama Monorail, Yokohama Municipal, and more
- 720+ stations, 94 railway lines
- Real-time train positions and delays (where available)
- Multilingual station names (Japanese, English, Korean, Chinese)

## Attribution

Data provided by [ODPT (Association for Open Data of Public Transportation)](https://www.odpt.org/).

## License

MIT
