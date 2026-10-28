import { StrictMode, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ProductImageReveal } from '../../src/components/product-image-reveal';
import { createProductRefraction } from '../../src/lib/product-refraction';
import { referencePixel } from './reference';
import './style.css';

const svg = (color: string) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="180" height="100"><rect width="180" height="50" fill="${color}"/><rect y="50" width="180" height="50" fill="blue"/></svg>`)}`;
function App() {
  const [src, setSrc] = useState(new URLSearchParams(location.search).get('src') || svg('red'));
  const [mounted, setMounted] = useState(true);
  const [count, setCount] = useState(0);
  Object.assign(window, { change: () => setSrc(svg('lime')), unmount: () => setMounted(false), rerender: () => setCount(n => n + 1) });
  const size = new URLSearchParams(location.search).has('pixels') ? 393 : 160;
  return <><div id="surface" style={{ position: 'relative', width: size, height: size, backgroundColor: '#e6ccaa' }}>
    {mounted && <ProductImageReveal src={src} alt="Product photo" fill priority sizes="(max-width: 768px) 100vw, 50vw" className="object-contain p-8" backgroundColor="#e6ccaa" />}
    <div id="badge">Sold</div>
  </div><output>{count}</output></>;
}
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
Object.assign(window, { createProductRefraction, referencePixel });
