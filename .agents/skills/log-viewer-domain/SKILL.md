---
name: Log Viewer Domain
description: Invoke when changing server-side file access, log parsing, Tracy HTML handling, or API contracts for the log viewer.
---

# Log Viewer Domain Skill

Use this skill when changing server-side file access, log parsing, Tracy HTML handling, or API contracts for the log viewer.

## Core invariants

- The application is read-only. Do not add upload, edit, delete, move, or rename behavior for files in `LOG_DIRECTORY` unless the user explicitly changes the product scope.
- `LOG_DIRECTORY` is the only allowed filesystem root.
- Never expose the whole log directory as static assets.
- Every endpoint that accepts a filename must normalize and validate the path before reading.
- Reject path traversal, absolute paths supplied by clients, nested paths that escape the root, and unexpected file extensions.

## Log format

Sample log files use a Monolog-like format:

```text
[2026-05-02T17:59:15.861353+02:00] default.ERROR: Message {context} {extra}
```

When parsing logs:

- tolerate lines that do not match the expected format,
- keep the original raw line,
- preserve `timestamp`, `channel`, `level`, `message`, `context`, and `extra` when available,
- surface source metadata such as `file`, `line`, `class`, `function`, and `memory_peak_usage` from `extra`,
- avoid throwing away entries just because JSON parsing fails.

## Tracy HTML handling

- Tracy `.html` files may contain sensitive stack traces, request data, environment values, and application internals.
- Raw Tracy endpoints must only serve `.html` files inside `LOG_DIRECTORY`.
- Preview Tracy files in a sandboxed iframe and provide a fallback raw link.
- Extract summaries from `<title>` as best effort; missing or malformed titles must not break the list endpoint.

## Linking logs to Tracy files

- Prefer explicit `.html` or `exception--*.html` references found in the log line.
- If no explicit reference exists, related Tracy files may be suggested by inferred date.
- Label date-based matches as candidates, not guaranteed matches.

## Testing focus

- Path traversal protection is mandatory test coverage.
- Parser tests should cover valid Monolog lines and raw fallback lines.
- API tests or manual checks should use the sample files in `./files`.
