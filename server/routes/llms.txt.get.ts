import { applyAgentSecurityHeaders } from '../services/agentFormatter'

const LLMS_TXT_CONTENT = `# Morris App Log Viewer — Coding Agent API

Read-only HTTP diagnostic interface for inspecting recent PHP application logs (\`.log\`) and Tracy exception snapshots (\`.html\` + \`.md\`).
All agent endpoints automatically normalize container/local absolute paths to repository-relative paths (e.g. \`src/...\`, \`bin/...\`, \`vendor/...\`) and redact common secrets (\`apiKey\`, \`token\`, \`password\`, \`secret\`, \`cookie\`, \`Authorization\`, DSN credentials).

## Response Format

- Default: \`text/markdown; charset=utf-8\` (compact, token-efficient for LLMs)
- Optional JSON: add \`?format=json\` or send \`Accept: application/json\`
- Force Markdown even with JSON Accept header: \`?format=markdown\`

## Recommended Two-Step Triage Workflow

1. **Discover grouped incidents first:** call \`GET /api/agent/incidents\` to get deduplicated recent errors across both \`.log\` files and Tracy dumps, with counts, timestamps, normalized \`file:line\` locations, and links to details.
2. **Fetch targeted details on demand:** open only the relevant Tracy dump via \`GET /api/agent/tracy/:file\` (truncated by default so large argument dumps do not flood context) or inspect surrounding log lines via \`GET /api/agent/logs/:file\`.

## Endpoints

### \`GET /api/agent/incidents\`
Aggregated, deduplicated overview of recent \`ERROR\`, \`CRITICAL\`, \`ALERT\`, and \`EMERGENCY\` log entries and Tracy exceptions.

Query parameters:
- \`days\` — lookback window in days (integer \`1\`–\`90\`, default \`7\`)
- \`maxFiles\` — maximum newest files to scan (integer \`1\`–\`100\`, default \`20\`)
- \`limit\` — maximum grouped incidents to return (integer \`1\`–\`100\`, default \`20\`)
- \`level\` — filter by severity level (e.g. \`ERROR\`, \`CRITICAL\`, \`ALERT\`, \`EMERGENCY\`)
- \`source\` — filter by source: \`all\` (default), \`log\`, or \`tracy\`
- \`q\` — case-insensitive fulltext filter across titles, messages, paths, correlations, and filenames
- \`format\` — \`markdown\` (default) or \`json\`

Examples:
- \`GET /api/agent/incidents\`
- \`GET /api/agent/incidents?days=14&source=tracy&limit=10\`
- \`GET /api/agent/incidents?q=HarvestTimeDownloader&format=json\`

### \`GET /api/agent/tracy/:file\`
Sanitized Tracy exception detail. Accepts either the \`.html\` snapshot filename or its companion \`.md\` alias. Returns sanitized companion Markdown when available, or sanitized HTML metadata (HTTP 200) when no \`.md\` dump exists.

Query parameters:
- \`maxLines\` — maximum lines of sanitized Markdown to return (integer \`10\`–\`5000\`, default \`300\`)
- \`full\` — set \`full=1\` to return the complete sanitized Markdown dump without truncation
- \`format\` — \`markdown\` (default) or \`json\`

Examples:
- \`GET /api/agent/tracy/exception--2026-07-23--14-27--10e7aad62c.html\`
- \`GET /api/agent/tracy/exception--2026-07-23--14-27--10e7aad62c.html?maxLines=150\`
- \`GET /api/agent/tracy/exception--2026-07-23--14-27--10e7aad62c.html?full=1\`

### \`GET /api/agent/logs/:file\`
Sanitized, filtered entries from a single \`.log\` file (newest first).

Query parameters:
- \`level\` — exact log level (e.g. \`ERROR\`, \`WARNING\`, \`INFO\`)
- \`q\` — case-insensitive fulltext search
- \`from\` / \`to\` — ISO-8601 timestamp range bounds
- \`limit\` — entries per page (integer \`1\`–\`MAX_LOG_ENTRIES\`, default \`50\`)
- \`offset\` — pagination offset (integer \`>= 0\`, default \`0\`)
- \`format\` — \`markdown\` (default) or \`json\`

Examples:
- \`GET /api/agent/logs/app-log-2026-07-23.log?level=ERROR&limit=20\`
- \`GET /api/agent/logs/app-log-2026-07-23.log?q=req-123&format=json\`
`

export default defineEventHandler((event) => {
	applyAgentSecurityHeaders(event, 'markdown')

	return LLMS_TXT_CONTENT
})
