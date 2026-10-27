import { lazy, Suspense } from "react";

import { MapSurface } from "./surface";

/**
 * MapLibre reaches for `window` at import time, so every map surface is loaded
 * on the client only. Each fallback is the same surface the map mounts into:
 * the browse map keeps its reel running across the handoff, while the inline
 * maps hold a quiet surface until they can fade in.
 */
const browseLoading = () => <MapSurface loader />;
const inlineLoading = () => <MapSurface />;

const StickerMapCanvas = lazy(() =>
  import("./canvas").then((module) => ({ default: module.StickerMap })),
);
const RouteMapCanvas = lazy(() =>
  import("./canvas").then((module) => ({ default: module.RouteMap })),
);
const PinMapCanvas = lazy(() =>
  import("./canvas").then((module) => ({ default: module.PinMap })),
);

export function StickerMap(props: React.ComponentProps<typeof StickerMapCanvas>) {
  return <Suspense fallback={browseLoading()}><StickerMapCanvas {...props} /></Suspense>;
}

export function RouteMap(props: React.ComponentProps<typeof RouteMapCanvas>) {
  return <Suspense fallback={inlineLoading()}><RouteMapCanvas {...props} /></Suspense>;
}

export function PinMap(props: React.ComponentProps<typeof PinMapCanvas>) {
  return <Suspense fallback={inlineLoading()}><PinMapCanvas {...props} /></Suspense>;
}
