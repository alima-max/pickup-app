# Product Image Reveal

`ProductImageReveal` adds a once-per-source WebGL2 reveal using the existing `Image` helper and loading indicator. It accepts image props (except external refs) plus `backgroundColor`. Preserve the relative square container, `object-contain p-8`, background and sold overlay; key by item.id when products share an asset URL. No runtime dependency is added.

## Source And Math

GLSL ES 3 translates the supplied "Pattern refraction" WGSL `main.ts`, associated with published tool 1650660515974921293/version 7050. Its manifest specifies version 2, isAnimated=false, usesMouse=false; manifest version 2 does not prove byte identity with published version 7050. No author/license was supplied.

[Figma reference](https://www.figma.com/design/7IEmEC17gKjFAObj8CrdFy?node-id=15-74)

This is a fixed specialization: Lenticular pattern 0, Zero wrap 0, frost 0, center 50/50. Other pattern/wrap/noise branches are omitted, not approximated. Preserved math includes `pow(sin((gridPos.x*.5+.5)*PI),.7)`, saturated height multiplied by `pow(height,.001)`, finite normal offsets .125 and Z .0125, column-major rotation, and per-channel refract eta 1.333 +/- dispersion. Total internal reflection yields a zero vector. Out-of-bounds UVs return transparent black; in-bounds filtering is linear/clamp-to-edge. Alpha comes from GREEN. Sampling remains 6x6 normals and 108 texture lookups/fragment before driver optimization.

Host mappings: GPU amount = UI*10 (initial -220); dispersion = UI/100*.25 (initial .01); angle = -PI/4; radius 8.15999984741211 maps through `20+radius/100*980` to 99.96799850463867 logical pixels. Smoothness is max(0,.001). Logical dimensions drive the math independently of the DPR-scaled backing texture.

## Timing And Lifecycle

Seconds, using cubic-bezier(0,0,.58,1) with X inversion:

| Property | Start / hold | End |
| --- | --- | --- |
| Canvas opacity | 0 at 0 | 1 at .24 |
| UI amount | -22 at 0 and .12 | 0 at 1.15 |
| UI dispersion | 4 at 0 and .12 | 0 at 1.00 |

Playback starts after decode, capture, a successful first draw and best-effort viewport entry. Only host canvas opacity fades; the native image is hidden to prevent leakage. Capture includes object-fit, padding and background. At 1.15 seconds the native image is restored indefinitely, with no loops or extra transforms. Canvas is aria-hidden, pointer-transparent and below the sold overlay; native alt text remains accessible.

Fresh canvases make StrictMode setup safe. Cached images and late decode/source callbacks are guarded. Reduced motion, GPU/compile/upload/decode failures, CORS rejection, context loss, resize, background visibility, pagehide and unmount cancel to native. Listeners, observers, rAF and GPU resources are released. Errors stop the spinner and expose a photo fallback. Asset URLs/CORS attributes are never rewritten.

## Verification

Using existing development dependencies and an installed Playwright Chromium:

```sh
pnpm exec playwright install chromium
node scripts/test-product-image-reveal.mjs
node scripts/test-product-image-reveal-browser.mjs
pnpm exec tsc --noEmit -p tests/product-image-reveal/tsconfig.json
```

Node transpiles the import-free timing module with TypeScript, checking timeline, mappings, easing inversion and monotonicity. Isolated Vite config/JSX uses the real Image helper, test spinner and separate no-CORS origin. The 18 Chromium/SwiftShader cases cover lifecycle/cancellation and CPU-reference color/green-alpha/zero-wrap checks. Contain/background capture is checked at 393x393/DPR 2; smaller lifecycle fixtures reduce software-GPU scheduling noise.

Focused tests/typecheck are not full-app build/lint verification or CDN/mobile GPU validation. No Figma pixel parity is claimed. Browser color management/precision may differ; 108 lookups are costly at high DPR. Arbitrary filters, masks, transforms, gradients, complex object-position and SSR pre-hydration paint are not reconstructed. Resize cancels rather than rebuilds.
