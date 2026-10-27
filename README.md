# Pickup

A fictional local resale marketplace, demoed in Bengaluru. Buyers can choose delivery at checkout: a neighbor collects the item from the seller and brings it over, rather than having to coordinate with the seller.

**Live demo:** [https://pickup.figma.site](https://pickup.figma.site)

## Background

Pickup was created for **Config India**, in service of a more cohesive launch narrative for code-centric features like Code Layers, Payload, Code Connect, DS Home, and Specs.

Rather than starting with the visual identity and static mocks (as with prior Screentime brands), this project began as a generic frontend codebase, and the brand and content emerged from there. Hopefully, this reflects the nature of many customer products, whose source of truth is the production codebase.

"Local resale with delivery" was chosen for two main reasons:

- Checkout and delivery experiences are regionally topical in India, and underrepresented in Figma's existing demo brands
- Map interactions and live activities are ideal use cases for Code Layers, because they're so difficult to design with static mocks

The demo app uses sample content stored in the repo, and state is persisted via local storage. Many of the items for sale are real belongings from Brand Studio Figmates!

## Quickstart

### Local

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). 

The map loads OpenFreeMap Positron tiles through MapLibre (network required, no API key).

Useful checks (Playwright scripts need Chromium and a running dev server):

```bash
npm run typecheck
npm run lint
npx playwright install chromium   # once
npm run shots                     # phone + desktop screenshots → .screenshots/
npm run flow                      # buy an item and sample delivery tracking
```

Set `BASE_URL` if the app is not on port 3000, or `SCALE=2` for retina captures.

### Deploy (Figma Cloud)

Two sites so WIP doesn't overwrite the live demo:

| Site | URL | Command |
| --- | --- | --- |
| Staging | [https://pickup-staging.figma.site](https://pickup-staging.figma.site) | `npm run deploy:staging` |
| Production | [https://pickup.figma.site](https://pickup.figma.site) | `npm run deploy` or `npm run deploy:production` |

Once per machine: `npx @payloadcms/figma@alpha login`

Each command builds the Vite `dist/` output and uploads it to the matching Figma Cloud project using the Vite adapter. Staging reads gitignored `.env.staging-figma`; production prefers `.env.production-figma` and falls back to `.env`. Later deploys overwrite that site only. The CLI cannot rename a subdomain; `--subdomain` is only used when creating a project.

A publish usually takes 2–3 minutes to finish propagating. Do not commit `.env*`.

## Architecture

**Stack:** Vite, React 19, React Router, TypeScript, Tailwind v4, shadcn/ui on Radix, Heroicons, Zustand (`persist`), MapLibre GL.

The app is a client-side marketplace with a static catalog and a simulated courier. State stored in `localStorage` still waits on `useHydrated()` before it is displayed.

### Data and state

- `[src/lib/data/items.ts](src/lib/data/items.ts)` — seeded listings (cutout photos, INR prices, real Bengaluru neighbourhoods). Market feed vs. the demo user’s own stall are split here.
- `[src/lib/data/neighborhoods.ts](src/lib/data/neighborhoods.ts)` — named drop-off / listing locations.
- `[src/lib/store.ts](src/lib/store.ts)` — Zustand store persisted under `pickup-bengaluru-v1`: saved IDs, orders, listings, recent searches.
- `[src/lib/types.ts](src/lib/types.ts)` — categories, conditions, item size, fulfillment, delivery stages.
- `[src/lib/geo.ts](src/lib/geo.ts)` — home pin in Indiranagar, haversine distances, delivery fees, `₹` formatting.
- `[src/lib/browse.ts](src/lib/browse.ts)` — category (URL query so list/map stay in sync), search matching.
- `[src/lib/delivery.ts](src/lib/delivery.ts)` — a ~90s animation standing in for a ~38 minute trip. Progress is derived from `placedAt`, so leaving and returning resumes instead of restarting.
- `[src/lib/clock.ts](src/lib/clock.ts)` — shared ticking clock via `useSyncExternalStore`.

Clearing site data resets the demo.

### Routing and chrome

```
src/main.tsx            React Router routes and sheet presentation
src/app/                Existing page components and styles
  page.tsx              list browse
  map/page.tsx          map browse (same catalog, different presentation)
  item/[id]/page.tsx    listing detail
  checkout/[id]/page.tsx delivery vs self-pickup
  delivery/[orderId]/   live courier + timeline
  search/, sell/, selling/, saves/, you/, …
  design-system/        in-app visual review of tokens and components
```


`[AppShell](src/components/app-shell.tsx)` wraps browse with a floating header and bottom nav. `[PersistentMapView](src/components/persistent-map-view.tsx)` **stays mounted** across navigation and is only shown on `/map`, so MapLibre does not re-init on every route change.

Search, categories, item detail, and You open as **sheets** when reached through in-app links. React Router stores the previous location behind `[RouteSheet](src/components/route-sheet.tsx)`. Refreshing or loading a route directly renders the same component as a full page. Hosts must serve `index.html` for unknown paths so direct links work.

### Maps

MapLibre canvases load through `React.lazy` in `[src/components/map/](src/components/map/)`. There are three surfaces: browse stickers, a courier **route** map, and a simple **pin** map on item detail. Style overrides in `style.ts` hide extra labels and tint land/water toward the Pickup palette so photos stay the loudest color. `npm install` copies MapLibre’s worker into `public/maplibre/`.

### UI

- `[packages/design-system/](packages/design-system/)` — the Pickup design system, published to GitHub Packages as `@figma-demos/pickup-design-system`: shadcn primitives restyled with Pickup tokens, product patterns (page container, sticky action bar, summary card), and the palette, semantic color, spacing, radius, elevation, and typography tokens. The app imports it by package name. Its `[README](packages/design-system/README.md)` covers installing it in other apps and releasing new versions.
- `[src/components/](src/components/)` — domain components (item cards, browse chrome, maps) that compose the design system
- `/design-system` is the in-app review of ramps, semantics, and components

Mobile-first: thumb-height actions, full-bleed maps, bottom sheets. The three original Google fonts ship with the design system in `packages/design-system/fonts/`, alongside their licenses, so typography does not depend on a font request at runtime. From `md` up, browse chrome becomes a header; at `lg` the map screen splits into a results column beside a persistent map.

### Demo limits

No payments, accounts, or messaging. Listing photos come from a stock library. Couriers are simulated. Item photos are generated stand-ins, not real inventory.

## What’s next

The code already has a visual system (tokens, primitives, `/design-system`). The next step is to **publish a Figma library** from that system and **wire Code Connect** so canvas components stay mapped to these files.
