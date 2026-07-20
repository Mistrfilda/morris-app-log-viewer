---
name: log-viewer-domain
description: Use when changing server-side file access, log parsing, file summaries, Tracy HTML handling, Nitro API contracts, shared API types, or performance-sensitive reading of log files.
---

# Log Viewer Domain Skill

## Core invariants

- The application is read-only. Do not add upload, edit, delete, move, or rename behavior for files in `LOG_DIRECTORY` unless the user explicitly changes the product scope.
- `LOG_DIRECTORY` is the only allowed filesystem root.
- Never expose the whole log directory as static assets.
- Every endpoint that accepts a filename must normalize and validate the path before reading.
- Reject path traversal, absolute paths supplied by clients, nested paths that escape the root, and unexpected file extensions.
- Confirm the requested file has the expected configured kind before returning metadata or contents.

## API contracts

- Keep responses shared by server and client in `types/api.ts`.
- Update endpoint responses, shared types, and frontend consumers together.
- Return HTTP 400 for missing or invalid query/path input and HTTP 404 for valid filenames that do not resolve to an available configured file.
- Parse and bound numeric query values before passing them to services.
- Reject invalid timestamps and ranges where `from` is after `to`.
- Encode filenames when constructing client URLs.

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
- Preview Tracy files in an iframe with an empty `sandbox` attribute and provide a fallback raw link.
- Preserve `content-type: text/html; charset=utf-8`, `x-content-type-options: nosniff`, `referrer-policy: no-referrer`, and a CSP that sandboxes the document and blocks scripts and external resources.
- Do not add `allow-scripts`, `allow-same-origin`, external resource origins, or telemetry without an explicit security review.
- Extract summaries from `<title>` as best effort; missing or malformed titles must not break the list endpoint.

## Linking logs to Tracy files

- Prefer explicit `.html` or `exception--*.html` references found in the log line.
- If no explicit reference exists, related Tracy files may be suggested by inferred date.
- Label date-based matches as candidates, not guaranteed matches.

## Large-file behavior

- Stream `.log` files line by line; do not replace streaming with whole-file reads without an explicit architecture change.
- Keep file-summary work bounded with limited concurrency.
- Keep summary cache entries keyed by a file signature that changes when file contents change, and prune entries for removed files.
- Preserve `MAX_LOG_ENTRIES` as the server-side upper bound for a requested page.
- When changing sorting, filtering, or aggregation, consider peak memory use for files much larger than the returned page.

## Testing focus

- Path traversal protection is mandatory test coverage.
- Parser tests should cover valid Monolog lines and raw fallback lines.
- API contract changes should cover invalid input, missing files, and bounded pagination at the closest practical service or handler level.
- Tracy security changes must verify path restrictions and preserved response headers.
- API tests or manual checks should use the sample files in `./files`.
