---
name: tailwind-plus-components
description: Use before composing or redesigning Vue/Tailwind UI. Inspect local `.twui/**/*.vue` Tailwind Plus examples for pages, forms, tables, lists, navigation, headings, stats, dropdowns, buttons, tabs, and similar visual blocks, then adapt the closest example to this Nuxt project.
---

## Purpose

Use `.twui` as the first source for visual structure and Tailwind classes. Keep Nuxt, Vue state, API consumption, and routing decisions in the `vue-tailwind-app` skill.

## Where to look

Search `.twui/**/*.vue` and choose the closest category before writing markup:

- `.twui/elements/` – buttons, button groups, avatars, badges, dropdowns, and small reusable UI elements.
- `.twui/forms/` – input groups, select menus, comboboxes, checkboxes, radio groups, toggles, action panels, and sign-in forms.
- `.twui/navigation/` – tabs, navbars, vertical navigation, command palettes, and navigation patterns.
- `.twui/lists/` – tables, feeds, stacked lists, and grid lists.
- `.twui/data-display/` – stats and description lists.
- `.twui/headings/` – page and section headings.
- `.twui/application-shells/` – sidebar, stacked, and multi-column shells.
- `.twui/feedback/` – alerts and empty states.
- `.twui/layout/` – dividers and layout helpers.
- `.twui/overlays/` – dialogs, drawers, and notifications.
- `.twui/page-examples/` – complete pages for high-level composition references.

If the exact component is unclear, search `.twui` by a short UI term such as `dropdown`, `tabs`, `table`, `input`, `stats`, `button`, or `heading`, then open the closest Vue example.

## Adaptation workflow

1. Identify the UI goal and pick one or two closest `.twui/**/*.vue` examples.
2. Copy only the relevant Vue template structure and Tailwind classes; do not paste unused demo items, placeholder content, or unrelated variants.
3. Preserve accessibility attributes from Tailwind Plus examples (`aria-*`, `role`, `sr-only`) unless the adapted component no longer needs them.
4. Replace inline SVGs with existing `@heroicons/vue` components.
5. Use `@headlessui/vue` only when the adapted interaction requires it.
6. Keep the final markup minimal and consistent with surrounding Vue components.

## Common pitfalls

- Do not generate Tailwind UI from memory when a close `.twui` example exists.
- Do not paste entire Tailwind Plus examples with unused menu items, demo images, dummy forms, or placeholder states.
- Do not keep inline SVGs, CDN script comments, or external Tailwind Plus setup snippets from the examples.
- Do not introduce real external HTTP assets in tests or templates just because an example references demo images.
- Do not change unrelated existing UI while adapting a component.
