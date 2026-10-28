import { useLayoutEffect, useRef, useState } from 'react';
import { ProgressIndicator } from '@figma-demos/pickup-design-system';
import Image, { type ImageProps } from '@/components/image';
import { REVEAL_SECONDS, revealAt } from '@/lib/product-image-reveal';
import { createProductRefraction } from '@/lib/product-refraction';

type Props = Omit<ImageProps, 'ref'> & { backgroundColor: string };

export function ProductImageReveal(props: Props) {
  // Source changes get fresh loading/entry state, even without a route remount.
  return <RevealImage key={`${props.src}|${props.srcSet ?? ''}|${props.backgroundColor}`} {...props} />;
}

function RevealImage({ backgroundColor, onLoad, onError, style, ...props }: Props) {
  const imageRef = useRef<HTMLImageElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);

  useLayoutEffect(() => {
    const image = imageRef.current!;
    // A new element per setup avoids reusing a deliberately lost GL context in StrictMode.
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'none', pointerEvents: 'none' });
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    let renderer: ReturnType<typeof createProductRefraction> | undefined;
    let stopped = false;
    let ready = false;
    let entered = !('IntersectionObserver' in window);
    let preparing = false;
    let started = false;
    let raf = 0;
    let start = 0;
    let observer: IntersectionObserver | undefined;
    let resize: ResizeObserver | undefined;
    const originalOpacity = image.style.opacity;
    const restore = () => {
      image.style.opacity = originalOpacity;
      canvas.style.display = 'none';
      canvas.style.opacity = '0';
    };
    const finish = () => {
      if (stopped) return;
      stopped = true;
      cancelAnimationFrame(raf);
      observer?.disconnect();
      resize?.disconnect();
      image.removeEventListener('load', prepare);
      image.removeEventListener('error', finish);
      canvas.removeEventListener('webglcontextlost', lost);
      motion.removeEventListener('change', preference);
      document.removeEventListener('visibilitychange', visibility);
      window.removeEventListener('pagehide', finish);
      window.removeEventListener('resize', finish);
      restore();
      renderer?.dispose();
      renderer = undefined;
      canvas.remove();
    };
    const lost = (event: Event) => { event.preventDefault(); finish(); };
    const preference = () => { if (motion.matches) finish(); };
    const visibility = () => { if (document.hidden) finish(); };
    const tick = (now: number) => {
      if (stopped) return;
      if (!start) start = now;
      const seconds = (now - start) / 1000;
      if (seconds >= REVEAL_SECONDS) { finish(); return; }
      const frame = revealAt(seconds);
      try {
        renderer!.render(frame.amount, frame.dispersion);
        canvas.style.opacity = String(frame.opacity);
        raf = requestAnimationFrame(tick);
      } catch { finish(); }
    };
    const play = () => {
      if (stopped || !ready || !entered || started) return;
      started = true;
      raf = requestAnimationFrame(tick);
    };
    async function prepare() {
      if (stopped || preparing || !image.complete) return;
      if (!image.naturalWidth) { setFailed(true); setLoaded(true); finish(); return; }
      preparing = true;
      const source = image.currentSrc;
      try {
        await image.decode();
        if (stopped || image.currentSrc !== source) { if (!stopped) finish(); return; }
        renderer!.prepare(image, backgroundColor);
        const first = revealAt(0);
        renderer!.render(first.amount, first.dispersion);
        ready = true;
        setLoaded(true);
        const box = canvas.getBoundingClientRect();
        resize = new ResizeObserver(() => {
          const next = canvas.getBoundingClientRect();
          if (Math.abs(next.width - box.width) > 0.1 || Math.abs(next.height - box.height) > 0.1) finish();
        });
        resize.observe(canvas);
        play();
      } catch { if (!stopped) { setLoaded(true); finish(); } }
    }
    if (image.complete) setLoaded(true);
    if (motion.matches || document.hidden) return;
    try { renderer = createProductRefraction(canvas); }
    catch { restore(); return; }
    image.after(canvas);
    image.style.opacity = '0';
    canvas.style.display = 'block';
    canvas.style.opacity = '0';
    canvas.addEventListener('webglcontextlost', lost);
    image.addEventListener('load', prepare);
    image.addEventListener('error', finish);
    motion.addEventListener('change', preference);
    document.addEventListener('visibilitychange', visibility);
    window.addEventListener('pagehide', finish);
    window.addEventListener('resize', finish);
    if ('IntersectionObserver' in window) {
      observer = new IntersectionObserver(entries => {
        if (entries.some(entry => entry.isIntersecting)) {
          entered = true;
          observer?.disconnect();
          play();
        }
      });
      observer.observe(image);
    }
    void prepare();
    return finish;
  }, [backgroundColor]);

  return <>
    <Image {...props} ref={imageRef} style={style}
      onLoad={event => { setLoaded(true); onLoad?.(event); }}
      onError={event => { setFailed(true); setLoaded(true); onError?.(event); }} />
    {!loaded && <ProgressIndicator label="Loading photo" className="absolute inset-0 m-auto size-6" />}
    {failed && <span role="status" className="absolute inset-0 flex items-center justify-center p-8">Photo unavailable</span>}
  </>;
}
