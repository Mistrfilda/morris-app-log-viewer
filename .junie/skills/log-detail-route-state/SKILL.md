---
name: log-detail-route-state
description: Use when changing log-detail filters, URL query state, pagination, selected entries, keyboard navigation, correlation filtering, Tracy return navigation, mobile inspector behavior, manual refresh, or auto-refresh.
---

# Log Detail Route State

## URL state

- Keep `q`, `level`, `from`, `to`, `page`, and `line` in the route query so links are reloadable and shareable.
- Treat route query values as the source of truth and normalize invalid values to safe defaults.
- Reset `page` and `line` when filters change.
- Reset `line` when the page changes.
- Select the requested line when present; otherwise select the first entry on the current page and normalize the URL.
- Encode filenames when constructing API and Tracy URLs.
- Accept `returnTo` only for internal `/logs/` paths and reject protocol-relative paths.

## Navigation semantics

- Use route replacement for filter and selection normalization that should not add noisy history entries.
- Use route navigation for deliberate page changes that users may want to revisit with Back.
- Keep correlation filtering equivalent to applying a text filter.
- Preserve the desktop sticky inspector and mobile dialog behavior.

## Browser lifecycle

- Access `window`, `document`, `localStorage`, and `matchMedia` only in client lifecycle code.
- Remove keyboard listeners and clear intervals on unmount.
- Ignore `/`, `J`, and `K` shortcuts while the user is typing in an editable control.
- Keep `/` focused on log search and `J`/`K` bounded to entries on the current page.

## Refresh behavior

- Keep auto-refresh opt-in and persist only that preference in local storage.
- Poll only while auto-refresh is enabled and the document is visible.
- Refresh detail data only when the current file size or modification time changes.
- Keep manual refresh available independently of auto-refresh.

## Verification

- Run `npm run typecheck` and `npm test`.
- For interaction changes, verify reload plus Back/Forward navigation, filters, pagination, selected line, `/`, `J`, `K`, manual refresh, and auto-refresh.
- Verify both the desktop inspector and mobile dialog when their shared behavior changes.
- Invoke `tailwind-plus-components` as well when changing visual structure.
