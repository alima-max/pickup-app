import { useEffect, useRef, useState } from "react";

import type { ImageProps } from "@/components/image";
import { ItemImage } from "@/components/item-image";
import {
  PRODUCT_REVEAL_PARAMS,
  createPatternRefraction,
  supportsWebGPU,
  type PatternRefraction,
} from "@/components/pattern-refraction/renderer";
import { playReveal, prefersReducedMotion } from "@/lib/reveal";
import { cn } from "@/lib/utils";

/** Past this, the reveal isn't worth waiting for; show the photo as is. */
const INIT_TIMEOUT_MS = 1500;

type Phase = "pending" | "playing" | "done";

const canReveal = () => supportsWebGPU() && !prefersReducedMotion();

/**
 * Listing photo that enters through Pattern refraction once per mount (or
 * source change), then settles to the ordinary <img>. The <img> stays in the
 * accessibility tree throughout; the effect canvas is decorative. Without
 * WebGPU, with reduced motion, or on any failure it renders as `ItemImage`.
 */
export function ProductImageReveal({ src, className, ...props }: ImageProps) {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [phase, setPhase] = useState<Phase>(() =>
    canReveal() ? "pending" : "done",
  );

  useEffect(() => {
    if (!canReveal()) {
      setPhase("done");
      return;
    }
    setPhase("pending");

    const controller = new AbortController();
    let renderer: PatternRefraction | undefined;
    let cancelReveal: (() => void) | undefined;
    const showCleanImage = () => setPhase("done");
    const giveUp = window.setTimeout(() => {
      controller.abort();
      showCleanImage();
    }, INIT_TIMEOUT_MS);

    (async () => {
      const image = new Image();
      image.src = src;
      await image.decode();
      controller.signal.throwIfAborted();

      const wrapper = wrapperRef.current;
      const canvas = canvasRef.current;
      const photo = wrapper?.querySelector("img");
      if (!wrapper || !canvas || !photo) throw new Error("Reveal unmounted");

      const renderScale = window.devicePixelRatio || 1;
      const bitmap = await rasterizeLikeImg(image, photo, wrapper, renderScale);
      controller.signal.throwIfAborted();
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;

      renderer = await createPatternRefraction(canvas, bitmap, renderScale, {
        signal: controller.signal,
        onLost: () => {
          if (cancelReveal) return cancelReveal();
          controller.abort();
          showCleanImage();
        },
      });
      bitmap.close();
      if (controller.signal.aborted) {
        renderer.dispose();
        return;
      }

      window.clearTimeout(giveUp);
      setPhase("playing");
      const active = renderer;
      cancelReveal = playReveal({
        draw: ({ opacity, amount, dispersion }) => {
          active.draw({ ...PRODUCT_REVEAL_PARAMS, amount, iorDispersion: dispersion });
          // The shader has no opacity uniform; composite it once, here.
          canvas.style.opacity = String(opacity);
        },
        showCleanImage,
        dispose: () => active.dispose(),
      });
    })().catch(() => {
      if (controller.signal.aborted) return;
      window.clearTimeout(giveUp);
      showCleanImage();
    });

    return () => {
      window.clearTimeout(giveUp);
      controller.abort();
      if (cancelReveal) cancelReveal();
      else renderer?.dispose();
    };
  }, [src]);

  return (
    <div ref={wrapperRef} className="absolute inset-0">
      <ItemImage
        src={src}
        {...props}
        className={cn(className, phase !== "done" && "opacity-0")}
      />
      {phase !== "done" && (
        <canvas
          ref={canvasRef}
          aria-hidden
          className="pointer-events-none absolute inset-0 size-full"
          style={{ opacity: 0 }}
        />
      )}
    </div>
  );
}

/**
 * Draws `image` the way `photo` lays it out (object-fit: contain inside its
 * padding box) at physical resolution, so the shader input and the final
 * native image line up pixel for pixel.
 */
function rasterizeLikeImg(
  image: HTMLImageElement,
  photo: HTMLImageElement,
  wrapper: HTMLElement,
  renderScale: number,
) {
  const box = wrapper.getBoundingClientRect();
  const style = getComputedStyle(photo);
  const padTop = parseFloat(style.paddingTop) || 0;
  const padRight = parseFloat(style.paddingRight) || 0;
  const padBottom = parseFloat(style.paddingBottom) || 0;
  const padLeft = parseFloat(style.paddingLeft) || 0;

  const contentWidth = box.width - padLeft - padRight;
  const contentHeight = box.height - padTop - padBottom;
  const fit = Math.min(
    contentWidth / image.naturalWidth,
    contentHeight / image.naturalHeight,
  );
  const drawWidth = image.naturalWidth * fit;
  const drawHeight = image.naturalHeight * fit;

  const canvas = new OffscreenCanvas(
    Math.max(1, Math.round(box.width * renderScale)),
    Math.max(1, Math.round(box.height * renderScale)),
  );
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No 2D context");
  context.scale(renderScale, renderScale);
  context.drawImage(
    image,
    padLeft + (contentWidth - drawWidth) / 2,
    padTop + (contentHeight - drawHeight) / 2,
    drawWidth,
    drawHeight,
  );
  return createImageBitmap(canvas);
}
