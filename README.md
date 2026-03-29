# claude-code-meter

Real-time token usage dashboard for [Claude Code](https://docs.anthropic.com/en/docs/claude-code) via OpenTelemetry.

Claude Code emits rich OpenTelemetry data — per-API-request token counts, cost, model info, and prompt/session correlation IDs. **claude-code-meter** captures this data locally, stores it in SQLite, and displays a live terminal dashboard. It also provides a **statusline** that renders directly below the Claude Code CLI.

No cloud services, no external dependencies beyond Node.js.

```
┌──────────────────────────────────────────────────────────────┐
│  claude-code-meter  ▸ Real-time token usage                  │
│                                                              │
│  Current Prompt (a1b2c3d4…)                                  │
│    Input      12.4k    Output      3.2k                      │
│    Cache Read 45.0k    Cache Write 1.5k                      │
│    Cost       $0.08    Requests    4                          │
│                                                              │
│  Session Totals (e5f6g7h8…)                                  │
│    Input      98.3k    Output      24.1k                     │
│    Cache Read 312.0k   Cache Write 8.7k                      │
│    Cost       $0.62    Prompts     12                         │
│    Requests   31                                             │
│                                                              │
│  Model Breakdown                                             │
│    Model                    │ Requests │ Input │ Output │ Cost│
│    claude-sonnet-4-20250514 │ 28       │ 91.2k │ 22.0k │$0.5│
│    claude-haiku-3-5-202501… │ 3        │ 7.1k  │ 2.1k  │$0.0│
│                                                              │
│  Recent API Calls                                            │
│    Time     │ Model                │ In   │ Out │ Cost │ Dur │
│    14:32:18 │ claude-sonnet-4-202… │ 4.2k │ 1.1k│$0.02│ 3.2s│
│    14:32:15 │ claude-sonnet-4-202… │ 3.8k │ 0.9k│$0.01│ 2.8s│
└──────────────────────────────────────────────────────────────┘
```

## How It Works

```
Claude Code  ──OTLP HTTP──▶  claude-code-meter (port 4318)
                                  ├── OTLP HTTP receiver (Node http module)
                                  ├── SQLite storage (~/.claude-code-meter/data.db)
                                  └── CLI dashboard (terminal UI)
```

Claude Code can export telemetry as OpenTelemetry log events. Each `claude_code.api_request` log event contains absolute per-request token counts (`input_tokens`, `output_tokens`, `cache_read_tokens`, `cache_creation_tokens`, `cost_usd`), plus `prompt.id` and `session.id` for correlation. claude-code-meter runs a local OTLP HTTP receiver, ingests these events, persists them to SQLite, and renders a live terminal dashboard.

## Requirements

- Node.js >= 18

## Installation

```bash
# Clone and build from source
git clone https://github.com/YOUR_USER/claude-code-meter.git
cd claude-code-meter
npm install
npm run build

# Link globally so `claude-code-meter` is available everywhere
npm link
```

## Quick Start

One-time setup — configures Claude Code to automatically export telemetry and show the statusline:

```bash
claude-code-meter setup
```

This writes the required env vars and statusline config into `~/.claude/settings.json`. Every future `claude` invocation will automatically export telemetry to the meter. No manual env vars, no shell aliases.

Now start the dashboard in one terminal, Claude Code in another:

```bash
# Terminal 1: Start the meter
claude-code-meter

# Terminal 2: Just run claude — telemetry is automatic now
claude
```

Send a prompt and the dashboard updates in real time. The statusline also appears directly inside the Claude Code CLI.

To remove the configuration later:

```bash
claude-code-meter unsetup
```

To check current configuration:

```bash
claude-code-meter status
```

### What `setup` Does

`claude-code-meter setup` adds two things to `~/.claude/settings.json`:

1. **`env`** — telemetry environment variables so every `claude` invocation exports OTLP data:
   ```json
   {
     "env": {
       "CLAUDE_CODE_ENABLE_TELEMETRY": "1",
       "OTEL_METRICS_EXPORTER": "otlp",
       "OTEL_LOGS_EXPORTER": "otlp",
       "OTEL_EXPORTER_OTLP_PROTOCOL": "http/json",
       "OTEL_EXPORTER_OTLP_ENDPOINT": "http://localhost:4318"
     }
   }
   ```

2. **`statusLine`** — token usage display inside the Claude Code CLI:
   ```json
   {
     "statusLine": {
       "type": "command",
       "command": "claude-code-meter statusline"
     }
   }
   ```

Your existing settings are preserved — `setup` only adds its keys, and `unsetup` only removes them.

Options:

```bash
claude-code-meter setup --port 9999       # Use a custom port
claude-code-meter setup --no-statusline   # Skip statusline, only configure telemetry
```

### Statusline

The statusline shows session token usage directly below the Claude Code CLI:

```
in:45.0k  out:12.0k  cache:32.0k  $1.23
```

It reads data that Claude Code provides directly — it works even without the OTLP dashboard running. Use both together for the best experience: statusline for a quick glance, dashboard for the full picture and persistent history.

### Manual Setup

If you prefer not to use `setup`, you can set the env vars yourself:

```bash
CLAUDE_CODE_ENABLE_TELEMETRY=1 \
OTEL_METRICS_EXPORTER=otlp \
OTEL_LOGS_EXPORTER=otlp \
OTEL_EXPORTER_OTLP_PROTOCOL=http/json \
OTEL_EXPORTER_OTLP_ENDPOINT=http://localhost:4318 \
claude
```

> **Important:** `OTEL_EXPORTER_OTLP_PROTOCOL=http/json` is required. The SDK defaults to `grpc` (port 4317, HTTP/2 binary framing), which this receiver cannot decode.

## CLI Commands

### `claude-code-meter setup`

Configure Claude Code to export telemetry automatically. Writes env vars and statusline config to `~/.claude/settings.json`.

```bash
claude-code-meter setup [options]

Options:
  -p, --port <port>    OTLP receiver port (default: 4318)
  --no-statusline      Skip statusline configuration
```

### `claude-code-meter unsetup`

Remove all claude-code-meter configuration from `~/.claude/settings.json`. Leaves other settings untouched.

### `claude-code-meter status`

Check whether Claude Code is currently configured for telemetry export.

### `claude-code-meter` (default: serve)

Start the OTLP receiver and live dashboard.

```bash
claude-code-meter [serve] [options]

Options:
  -p, --port <port>    OTLP receiver port (default: 4318)
  -d, --db <path>      SQLite database path (default: ~/.claude-code-meter/data.db)
```

The live dashboard shows four sections that update on every incoming API request:

| Section | Description |
|---------|-------------|
| **Current Prompt** | Token breakdown and cost for the active prompt |
| **Session Totals** | Cumulative tokens and cost for the entire session |
| **Model Breakdown** | Per-model request counts, tokens, and cost |
| **Recent API Calls** | Last 10 API requests with timing details |

Press `Ctrl+C` to stop.

### `claude-code-meter statusline`

Output a compact status line for Claude Code. Reads JSON from stdin (provided by Claude Code's statusline feature).

```bash
# Typically called by Claude Code, not manually:
echo '{"model":{"display_name":"Opus"},"cost":{"total_cost_usd":0.42},...}' | claude-code-meter statusline
```

### `claude-code-meter history`

Show a summary table of recent sessions.

```bash
claude-code-meter history [options]

Options:
  -d, --db <path>      SQLite database path (default: ~/.claude-code-meter/data.db)
```

Example output:

```
  Session History

┌───────────────┬─────────────────┬─────────────────┬─────────┬──────────┬───────┬────────┬────────────┬───────┐
│ Session ID    │ First Seen      │ Last Seen       │ Prompts │ Requests │ Input │ Output │ Cache Read │ Cost  │
├───────────────┼─────────────────┼─────────────────┼─────────┼──────────┼───────┼────────┼────────────┼───────┤
│ sdk-telemetr… │ Mar 29, 2:30 PM │ Mar 29, 3:15 PM │ 12      │ 47       │ 215k  │ 52.3k  │ 890k       │ $1.84 │
│ f7e8d9c0b1a2… │ Mar 28, 9:00 AM │ Mar 28, 11:42 AM│ 8       │ 31       │ 98.3k │ 24.1k  │ 312k       │ $0.62 │
└───────────────┴─────────────────┴─────────────────┴─────────┴──────────┴───────┴────────┴────────────┴───────┘
```

### `claude-code-meter session <id>`

Show a detailed per-prompt breakdown for a specific session. Supports exact, prefix, and substring matching on the session ID — so renamed sessions (via `/rename` in Claude Code) can be found by any part of the name.

```bash
claude-code-meter session <id> [options]

Options:
  -d, --db <path>      SQLite database path (default: ~/.claude-code-meter/data.db)
```

Example:

```bash
# Full ID, prefix, or any substring
claude-code-meter session a1b2c3
claude-code-meter session dashboard      # matches "sdk-telemetry-dashboard-integration"
claude-code-meter session telemetry      # also matches it
```

```
  Session: sdk-telemetry-dashboard-integration

  First seen: Mar 29, 2:30 PM
  Last seen:  Mar 29, 3:15 PM
  Prompts:    12
  Requests:   47
  Total cost: $1.84

  Per-Prompt Breakdown

┌───┬──────────────┬──────────┬───────┬────────┬────────────┬─────────────┬───────┐
│ # │ Prompt ID    │ Requests │ Input │ Output │ Cache Read │ Cache Write │ Cost  │
├───┼──────────────┼──────────┼───────┼────────┼────────────┼─────────────┼───────┤
│ 1 │ p1a2b3c4d5e… │ 8        │ 32.1k │ 8.4k   │ 120k       │ 2.1k        │ $0.28 │
│ 2 │ p6f7g8h9i0j… │ 12       │ 55.0k │ 14.2k  │ 230k       │ 3.5k        │ $0.51 │
│ 3 │ pk1l2m3n4o5… │ 27       │ 128k  │ 29.7k  │ 540k       │ 3.1k        │ $1.05 │
└───┴──────────────┴──────────┴───────┴────────┴────────────┴─────────────┴───────┘
```

### `claude-code-meter export`

Export raw API request data as JSON or CSV.

```bash
claude-code-meter export [options]

Options:
  --csv                 Export as CSV
  --json                Export as JSON (default)
  --since <date>        Only include data after this date (ISO 8601)
  -d, --db <path>      SQLite database path (default: ~/.claude-code-meter/data.db)
```

Examples:

```bash
# Export everything as JSON
claude-code-meter export > data.json

# Export last week as CSV
claude-code-meter export --csv --since 2025-03-22 > week.csv

# Pipe into jq for analysis
claude-code-meter export | jq '[.[].cost_usd] | add'
```

## Troubleshooting

### No sessions are being logged

The easiest fix — run `claude-code-meter setup` and restart Claude Code. This writes all required env vars to `~/.claude/settings.json`.

If you're setting env vars manually, the most common cause is **missing `OTEL_EXPORTER_OTLP_PROTOCOL=http/json`**. The SDK defaults to `grpc` (port 4317, HTTP/2 binary framing), which this receiver can't decode. Run `claude-code-meter status` to check your configuration.

### Dashboard says "Waiting for data" but Claude Code is running

1. Run `claude-code-meter status` to verify configuration
2. Check that the port matches (`--port` flag on claude-code-meter vs configured endpoint)
3. Test the endpoint manually:
   ```bash
   curl -X POST http://localhost:4318/v1/logs \
     -H 'Content-Type: application/json' \
     -d '{"resourceLogs":[]}'
   # Should return: {"partialSuccess":{}}
   ```

### Data exists but `history` shows nothing

Make sure both the `serve` command and the `history` command use the same `--db` path. The default is `~/.claude-code-meter/data.db`.

## Data Storage

All data is stored locally in a SQLite database at `~/.claude-code-meter/data.db` (configurable with `--db`).

### Schema

**api_requests** — One row per Claude API call:

| Column | Type | Description |
|--------|------|-------------|
| `timestamp` | INTEGER | Unix milliseconds |
| `session_id` | TEXT | Claude Code session identifier |
| `prompt_id` | TEXT | Individual prompt identifier |
| `model` | TEXT | Model name |
| `input_tokens` | INTEGER | Input tokens consumed |
| `output_tokens` | INTEGER | Output tokens generated |
| `cache_read_tokens` | INTEGER | Tokens read from prompt cache |
| `cache_creation_tokens` | INTEGER | Tokens written to prompt cache |
| `cost_usd` | REAL | Cost in USD |
| `duration_ms` | REAL | API call duration |

**sessions** — One row per Claude Code session:

| Column | Type | Description |
|--------|------|-------------|
| `session_id` | TEXT (PK) | Session identifier |
| `first_seen` | INTEGER | Timestamp of first activity |
| `last_seen` | INTEGER | Timestamp of last activity |

**user_prompts** — Marker for each user prompt event:

| Column | Type | Description |
|--------|------|-------------|
| `timestamp` | INTEGER | Unix milliseconds |
| `session_id` | TEXT | Session identifier |
| `prompt_id` | TEXT | Prompt identifier |

You can query the database directly with any SQLite client:

```bash
sqlite3 ~/.claude-code-meter/data.db \
  "SELECT model, COUNT(*), SUM(cost_usd) FROM api_requests GROUP BY model"
```

## OTLP Protocol Support

The receiver accepts standard OpenTelemetry HTTP payloads:

| Endpoint | Purpose |
|----------|---------|
| `POST /v1/logs` | Log records (primary data source) |
| `POST /v1/metrics` | Metrics (accepted, not processed) |

**Content types:**

- `application/json` — OTLP JSON encoding
- `application/x-protobuf` — OTLP protobuf encoding (requires proto descriptor at `proto/otlp.json`)

**Content encoding:** gzip is supported transparently.

The receiver handles multiple event name locations:
- `body.stringValue` (standard OTLP)
- `body.kvlistValue` with `event.name` key
- `event.name` attribute (some SDK versions)

### Enabling Protobuf Support

Protobuf decoding requires a compiled descriptor file:

```bash
# Install protobufjs CLI tools
npm install -g protobufjs-cli

# Clone OpenTelemetry proto definitions
git clone https://github.com/open-telemetry/opentelemetry-proto.git /tmp/otlp-proto

# Compile to JSON descriptor
pbjs -t json \
  /tmp/otlp-proto/opentelemetry/proto/collector/logs/v1/logs_service.proto \
  /tmp/otlp-proto/opentelemetry/proto/collector/metrics/v1/metrics_service.proto \
  -p /tmp/otlp-proto \
  -o proto/otlp.json

# Rebuild
npm run build
```

JSON encoding works without this step.

## Environment Variables Reference

These are set automatically by `claude-code-meter setup`. Listed here for reference if configuring manually:

| Variable | Value | Required |
|----------|-------|----------|
| `CLAUDE_CODE_ENABLE_TELEMETRY` | `1` | Yes |
| `OTEL_METRICS_EXPORTER` | `otlp` | Yes |
| `OTEL_LOGS_EXPORTER` | `otlp` | Yes |
| `OTEL_EXPORTER_OTLP_PROTOCOL` | `http/json` | **Yes** (defaults to `grpc` which won't work) |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | `http://localhost:4318` | Yes |

## Project Structure

```
claude-code-meter/
├── bin/
│   └── claude-code-meter.js        # CLI entry point (#!/usr/bin/env node)
├── src/
│   ├── index.ts                    # CLI commands (commander)
│   ├── setup.ts                    # setup/unsetup/status for ~/.claude/settings.json
│   ├── types.ts                    # Shared TypeScript interfaces
│   ├── server/
│   │   ├── otlp-receiver.ts        # HTTP server for /v1/logs and /v1/metrics
│   │   ├── decode-json.ts          # Parse OTLP JSON payloads
│   │   ├── decode-protobuf.ts      # Parse OTLP protobuf payloads
│   │   └── normalize.ts            # Extract typed events from parsed data
│   ├── db/
│   │   ├── connection.ts           # SQLite connection (WAL mode, singleton)
│   │   ├── schema.ts               # Table and index creation
│   │   └── store.ts                # Prepared statements for insert + query
│   ├── aggregator/
│   │   └── aggregator.ts           # Event processing + in-memory live state
│   └── dashboard/
│       ├── live.ts                  # Real-time terminal dashboard
│       ├── report.ts               # Static history and session views
│       ├── statusline.ts           # Claude Code statusline renderer
│       └── format.ts               # Token/cost/time formatting helpers
├── proto/                           # OTLP protobuf descriptors (optional)
├── package.json
├── tsconfig.json
└── .gitignore
```

## Development

```bash
# Install dependencies
npm install

# Build once
npm run build

# Watch mode (rebuild on changes)
npm run dev

# Run directly
node dist/index.js

# Run with npm
npm start
```

## License

MIT
