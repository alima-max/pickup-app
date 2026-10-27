---
name: pickup-ui
description: Pickup-specific conventions layered on top of the shadcn skill. Use whenever building or editing UI in this repo — pages under src/app, components in src/components, the design system package in packages/design-system (shadcn primitives, patterns, tokens), Figma Code Connect files, or when running the shadcn CLI.
---

# Pickup UI

Pickup is a shadcn project (`radix-nova` style, Radix base, Tailwind v4, heroicons). Follow the `shadcn` skill for composition, styling, forms, and CLI rules. This skill only covers where Pickup differs.

## Where things live

The design system is an npm workspace package, `@figma-demos/pickup-design-system`, in `packages/design-system/`. The app imports its source directly (Vite alias and tsconfig `paths`), so edits hot-reload without a build.

- In the app, import primitives, patterns, and `cn` only from `@figma-demos/pickup-design-system`, never from package files.
- Inside the package, files import each other with relative paths (`./button`, `../lib/utils`). ESLint rejects `@/` there because that alias points at the app.
- `packages/design-system/src/components/` — shadcn primitives (the `ui` alias in the package's `components.json`), restyled with Pickup tokens.
- `packages/design-system/src/patterns/` — product patterns with no shadcn equivalent (`PageContainer`, `StickyActionBar`, `SummaryCard`, `PickupLogo`, `EmptyState`).
- `packages/design-system/src/index.ts` — the public barrel. Anything the app or other apps use must be exported here.
- `packages/design-system/css/` — `tailwind.css` (the Tailwind entry, imported by `src/app/globals.css`), `tokens/`, the vendored `shadcn.css`, and `fonts.css`. A prebuilt `dist/styles.css` is generated for apps without Tailwind.
- `src/components/` — app domain components (item cards, browse chrome, maps).
- `src/app/styles/chrome.css` and `map.css` — app-only tokens. They are not part of the package.
- `packages/design-system/figma/*.figma.ts` — parserless Code Connect templates. Their imports resolve to `@figma-demos/pickup-design-system`.
- `src/app/design-system/showcase.tsx` — rendered at `/design-system`. Update it when adding or restyling a primitive.

## Compose, don't wrap

Compose primitives at the call site (`Avatar` + `AvatarFallback`, `Field` + `FieldLabel`, `InputGroup` + `InputGroupAddon`, `RadioGroup` inside `FieldLabel` choice cards).

Keep a composite component when it owns behavior or maps 1:1 to a Figma component:

- `SearchField` owns the controlled search + clear interaction and composes `InputGroup`.
- `EmptyState` mirrors Figma's Empty component and composes the `Empty*` slots. Use the raw slots when a screen needs custom structure.

App helpers go in `@/lib/utils` (e.g. `initialsFromName`), which also re-exports the package's `cn`.

## Pickup tokens (keep them when restyling)

- Sizes: `h-control` / `size-control` (48px), `size-control-compact` (32px), `size-icon` (24px). Spacing is on an 8px grid.
- Typography: `type-*` utilities (`type-label-small`, `type-body-large`, …) instead of `text-sm`/`text-base`.
- Inputs: `inputSurfaceVariants` from `input-surface-variants.ts` (`filled` → `bg-card`, `outline` → `border-input`). `InputGroup` takes the same `variant` prop.
- Focus and invalid rings are full strength: `ring-3 ring-ring` / `ring-destructive` — no `/50` opacity.
- Hover fills use `bg-interaction-subtle`; disabled uses `text-muted-foreground` rather than half opacity.
- Icons: `@heroicons/react` only (24/outline by default). Never add lucide. Let primitives size icons (`data-icon`, `[&_svg]:size-icon`).

## Adding shadcn components

Run the CLI against the package: every command takes `-c packages/design-system`.

1. Preview first: `npx shadcn@latest add <name> -c packages/design-system --dry-run` (and `--diff <file>` for existing ones).
2. Add the component and decline overwrites for existing files. Never pass `--overwrite` without explicit approval — existing primitives carry Pickup styling.
3. Review every generated import and dependency. Rewrite `@/…` imports as relative paths (`../lib/utils`, `./button`), and add new dependencies to `packages/design-system/package.json`, not the root.
4. Restyle with the tokens above, export from `packages/design-system/src/index.ts`, and add a showcase example.
5. Run `npm run typecheck` and `npm run lint`.

## Publishing

To release, bump `version` in `packages/design-system/package.json` and push to `main`. The "Publish design system" workflow publishes to GitHub Packages and creates a release. The package README covers install and release details.

## Figma

- File: Pickup — Brand (`https://www.figma.com/design/QL2ziCPwTmHCUqlQCmhi5t/Pickup---Brand`). Code Connect URLs use this main file key.
- Name Figma components after the shadcn root (`Empty`, not `Empty state`) and name layers after slots (`EmptyMedia`, `EmptyTitle`, …). Expose content as component properties so templates use `getString` / `getBoolean` / `getInstanceSwap` rather than `findText` on hardcoded layer names.
- Code Connect templates emit the composed primitives exactly as app code would write them, importing from `@figma-demos/pickup-design-system`.
- Publish with `npm run figma:connect` (requires `FIGMA_ACCESS_TOKEN`).
