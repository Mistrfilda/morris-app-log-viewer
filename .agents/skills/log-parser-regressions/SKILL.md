---
name: log-parser-regressions
description: Use when changing Monolog-like line parsing, structured context or extra handling, log filtering, timestamp ordering, pagination, correlation extraction, Tracy-link extraction, file summaries, or their tests.
---

# Log Parser Regressions

## Change workflow

1. For a bug fix, add the smallest regression case that reproduces the failure before changing parser behavior.
2. For new behavior, define the accepted input and fallback behavior, then implement only that case and its focused tests.
3. Keep parsing tolerant: preserve the original `raw` line and return a usable entry when the expected format or JSON is malformed.
4. Run the focused parser tests, then the full suite. Run typecheck when shared API types change.

## Parsing invariants

- Preserve `timestamp`, `channel`, `level`, `message`, `context`, `extra`, `correlations`, and `tracyLinks` when available.
- Treat trailing context and extra segments as balanced JSON-like structures; account for nesting, strings, escapes, objects, and arrays.
- Keep invalid structured segments as text instead of discarding the entry.
- Keep JSON messages separate from trailing context and extra segments.
- Preserve empty context values without creating an empty display model.

## Filtering and ordering

- Compare timestamps as instants so timezone offsets order correctly.
- Keep unparseable timestamps deterministic and behind valid timestamps.
- Apply filters before pagination and paginate the final newest-first result.
- Keep `totalMatched` independent of the returned page size.
- Collect available levels from the file, not only from the current filtered page.

## Derived metadata

- Deduplicate correlations by key and normalized value, and retain the configured traversal depth limit.
- Deduplicate explicit Tracy filenames and return basenames only.
- Keep summary counts, latest entry, and latest error consistent with detail ordering.
- When changing `extra.morris` display hints, update `docs/monolog-context-display.md` and tests together.

## Verification

Run:

```bash
npm test -- tests/logParser.test.ts tests/logContextDisplay.test.ts tests/fileService.test.ts
npm test
```

Also run `npm run typecheck` when changing `types/api.ts` or parser return shapes.
