---
name: vue-tailwind-app
description: Use this skill when changing Nuxt pages, Vue components, composables, Tailwind styling, or frontend API consumption.
---

## Framework conventions

- Build the application with `Nuxt`, `Vue 3`, `TypeScript`, and Nitro `server/api` endpoints.
- Prefer Nuxt pages, composables, `useFetch`, `$fetch`, and URL query parameters before adding state management.
- Do not add `Pinia` for MVP unless the user asks for it or the state becomes genuinely shared and complex.
- Keep components small and purpose-driven.

## Tailwind Plus usage

- Invoke the `tailwind-plus-components` skill before composing or redesigning visual UI.
- Keep Vue behavior, routing, data fetching, and component boundaries consistent with this skill after adapting the visual pattern.

## Styling rules

- Use Tailwind utility classes directly in Vue templates for MVP.
- Prefer clear, boring layouts over custom abstractions.
- Use `@headlessui/vue` only where it matches the UI need.
- Use `@heroicons/vue` for icons instead of inline SVG copied from examples.

## Code style

- Use English identifiers and comments.
- Use tabs where the file style practically allows it.
- Keep API response types in shared `types/` files when they are used by both pages and components.
- Do not refactor unrelated UI while adding a page or component.
