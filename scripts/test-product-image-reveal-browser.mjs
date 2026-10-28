// Globals below are used only inside Playwright's browser callbacks.
/* global window, WebGL2RenderingContext, HTMLCanvasElement, DOMException, devicePixelRatio, Image, HTMLImageElement, Event */
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { createServer as httpServer } from 'node:http';
import { setTimeout } from 'node:timers';

const root = fileURLToPath(new URL('../', import.meta.url));
const server = await createServer({ root, configFile: false, envFile: false,
  optimizeDeps: { entries: ['tests/product-image-reveal/index.html'] },
  server: { host: '127.0.0.1', port: 0 }, resolve: { alias: {
  '@': `${root}src`, '@figma-demos/pickup-design-system': `${root}tests/product-image-reveal/spinner.tsx`,
} }, esbuild: { jsx: 'automatic' } });
const assets = httpServer((request, response) => {
  const send = () => { response.setHeader('Content-Type', 'image/svg+xml'); response.end('<svg xmlns="http://www.w3.org/2000/svg" width="180" height="100"><rect width="180" height="100" fill="red"/></svg>'); };
  if (request.url === '/slow.svg') setTimeout(send, 400);
  else send();
});
let browser;
let passed = 0;
async function test(name, run, options = {}) {
  const context = await browser.newContext(options);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try { await run(page); assert.deepEqual(errors, []); console.log(`PASS ${name}`); passed++; }
  catch (error) {
    console.error(await page.evaluate(() => document.body.innerHTML), errors);
    throw error;
  }
  finally { await context.close(); }
}
const native = async page => {
  await page.waitForFunction(() => { const c = document.querySelector('canvas'); const i = document.querySelector('img'); return (!c || c.style.display === 'none') && i && i.style.opacity !== '0'; });
};
const playing = async page => page.waitForFunction(() => {
  const c = document.querySelector('canvas');
  return c?.style.display === 'block' && Number(c.style.opacity) > 0.05;
});
try {
  await server.listen();
  await new Promise((resolve, reject) => { assets.once('error', reject); assets.listen(0, '127.0.0.1', resolve); });
  const address = server.httpServer.address();
  const assetAddress = assets.address();
  assert.ok(address && typeof address !== 'string' && assetAddress && typeof assetAddress !== 'string');
  const base = `http://127.0.0.1:${address.port}/tests/product-image-reveal/`;
  const assetOrigin = `http://127.0.0.1:${assetAddress.port}`;
  browser = await chromium.launch({ headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

  await test('StrictMode: ready, reveal, unrelated render, final native and GL release', async page => {
    await page.addInitScript(() => {
      window.losses = 0;
      const original = WebGL2RenderingContext.prototype.getExtension;
      WebGL2RenderingContext.prototype.getExtension = function(name) {
        const ext = original.call(this, name);
        if (name !== 'WEBGL_lose_context' || !ext) return ext;
        return { loseContext() { window.losses++; ext.loseContext(); } };
      };
    });
    await page.goto(base);
    await playing(page);
    assert.equal(await page.locator('img').getAttribute('alt'), 'Product photo');
    assert.equal(await page.locator('canvas').getAttribute('aria-hidden'), 'true');
    assert.equal(await page.locator('img').evaluate(i => i.style.opacity), '0');
    await page.evaluate(() => window.rerender());
    await native(page);
    assert.ok(await page.evaluate(() => window.losses) >= 2, 'StrictMode probe and completed renderer released');
    await page.waitForTimeout(150);
    await native(page);
    assert.equal(await page.locator('[role=progressbar]').count(), 0);
  });
  await test('reduced motion initial', async page => {
    await page.goto(base);
    await native(page);
    await page.waitForTimeout(300);
    await native(page);
  }, { reducedMotion: 'reduce' });
  await test('reduced motion change during active playback', async page => {
    await page.goto(base); await playing(page);
    await page.emulateMedia({ reducedMotion: 'reduce' }); await native(page);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.waitForTimeout(100); await native(page);
  });
  await test('missing WebGL2 uses native', async page => {
    await page.addInitScript(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function(type, ...args) { return type === 'webgl2' ? null : get.call(this, type, ...args); }; });
    await page.goto(base); await native(page);
  });
  await test('GPU upload failure uses native', async page => {
    await page.addInitScript(() => { WebGL2RenderingContext.prototype.texImage2D = () => { throw new DOMException('tainted', 'SecurityError'); }; });
    await page.goto(base); await native(page);
    assert.equal(await page.locator('[role=progressbar]').count(), 0);
  });
  await test('context loss cancels playback', async page => {
    await page.goto(base); await playing(page);
    await page.locator('canvas').evaluate(c => c.getContext('webgl2').getExtension('WEBGL_lose_context').loseContext());
    await native(page);
  });
  await test('source replacement, resize and unmount cleanup', async page => {
    await page.goto(base); await playing(page);
    const previous = await page.locator('canvas').elementHandle();
    await page.evaluate(() => window.change());
    await playing(page);
    assert.equal(await previous.evaluate(c => c.isConnected), false);
    await page.locator('#surface').evaluate(s => { s.style.width = '350px'; });
    await native(page);
    await page.evaluate(() => window.unmount());
    assert.equal(await page.locator('img,canvas').count(), 0);
  });
  await test('image failure exposes fallback and removes spinner', async page => {
    await page.goto(`${base}?src=/missing-product.png`);
    await page.getByText('Photo unavailable').waitFor(); await native(page);
    assert.equal(await page.locator('[role=progressbar]').count(), 0);
  });
  await test('GPU zero amount: color, alpha, UV orientation, contain/padding and DPR', async page => {
    await page.goto(`${base}?pixels`); await page.locator('img').evaluate(i => i.decode()); await native(page);
    const pixels = await page.evaluate(async () => {
      const image = document.querySelector('img');
      const canvas = document.createElement('canvas');
      Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%' });
      document.querySelector('#surface').append(canvas);
      const renderer = window.createProductRefraction(canvas);
      renderer.prepare(image, '#e6ccaa'); renderer.render(0, 0);
      const gl = canvas.getContext('webgl2');
      const at = (x, y) => { const p = new Uint8Array(4); gl.readPixels(Math.floor(x * devicePixelRatio), canvas.height - 1 - Math.floor(y * devicePixelRatio), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p); return [...p]; };
      const values = [at(10, 10), at(100, 150), at(100, 240), [canvas.width, canvas.height]];
      renderer.dispose(); canvas.remove(); return values;
    });
    assert.deepEqual(pixels, [[230, 204, 170, 255], [255, 0, 0, 255], [0, 0, 255, 255], [786, 786]]);
  }, { deviceScaleFactor: 2 });
  await test('real cross-origin image without CORS stays native', async page => {
    await page.goto(`${base}?src=${encodeURIComponent(`${assetOrigin}/product.svg`)}`);
    await page.locator('img').evaluate(i => i.decode()); await native(page);
    assert.equal(await page.locator('img').evaluate(i => i.naturalWidth), 180);
    assert.equal(await page.locator('[role=progressbar]').count(), 0);
  });
  await test('nonzero refraction matches CPU color/green-alpha/zero-wrap reference', async page => {
    await page.goto(base); await native(page);
    const comparisons = await page.evaluate(async () => {
      const input = document.createElement('canvas'); input.width = input.height = 64;
      const ctx = input.getContext('2d');
      const pixels = ctx.createImageData(64, 64);
      for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
        const n = (y * 64 + x) * 4;
        pixels.data.set([x * 4, y * 4, (x + y) * 2, x < 32 ? 80 : 220], n);
      }
      ctx.putImageData(pixels, 0, 0);
      const host = document.createElement('div');
      Object.assign(host.style, { position: 'relative', width: '64px', height: '64px' });
      const image = new Image(); image.src = input.toDataURL();
      Object.assign(image.style, { width: '64px', height: '64px', objectFit: 'fill' });
      const canvas = document.createElement('canvas');
      Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '64px', height: '64px' });
      host.append(image, canvas); document.body.append(host); await image.decode();
      // Replicate only the browser's source RGBA conversion, not shader math.
      ctx.clearRect(0, 0, 64, 64); ctx.drawImage(image, 0, 0);
      const data = ctx.getImageData(0, 0, 64, 64).data;
      const r = window.createProductRefraction(canvas); r.prepare(image, 'transparent'); r.render(-40, 0.01);
      const gl = canvas.getContext('webgl2');
      const comparisons = [];
      for (const [x, y] of [[2, 2], [15, 30], [29, 20], [33, 40], [50, 10], [60, 60], [63, 0], [0, 63], [60, 2], [2, 60]]) {
        const p = new Uint8Array(4); gl.readPixels(x, 63 - y, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, p);
        comparisons.push({ actual: [...p], expected: window.referencePixel(data, 64, 64, x + 0.5, y + 0.5, -40, 0.01) });
      }
      let alphaDistinction = 0;
      let alphaError = 0;
      const all = new Uint8Array(64 * 64 * 4);
      gl.readPixels(0, 0, 64, 64, gl.RGBA, gl.UNSIGNED_BYTE, all);
      for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
        const green = window.referencePixel(data, 64, 64, x + 0.5, y + 0.5, -40, 0.01)[3];
        const red = window.referencePixel(data, 64, 64, x + 0.5, y + 0.5, -40, 0.01, 0.01)[3];
        alphaDistinction = Math.max(alphaDistinction, Math.abs(green - red));
        alphaError = Math.max(alphaError, Math.abs(green - all[((63 - y) * 64 + x) * 4 + 3]));
      }
      r.dispose(); host.remove(); return { comparisons, alphaDistinction, alphaError };
    });
    for (const { actual, expected } of comparisons.comparisons) actual.forEach((v, i) => assert.ok(Math.abs(v - expected[i]) <= 2, JSON.stringify({ actual, expected })));
    assert.ok(comparisons.comparisons.some(({ expected }) => expected[3] < 80), 'zero wrap includes transparent out-of-bounds samples');
    assert.ok(comparisons.alphaDistinction > 2, 'fixture distinguishes green alpha from red alpha');
    assert.ok(comparisons.alphaError <= 2, `green alpha max error ${comparisons.alphaError}`);
  });
  await test('preference change during delayed network load', async page => {
    await page.goto(`${base}?src=${encodeURIComponent(`${assetOrigin}/slow.svg`)}`, { waitUntil: 'domcontentloaded' });
    await page.emulateMedia({ reducedMotion: 'reduce' }); await native(page);
    await page.locator('img').evaluate(i => i.decode());
    await native(page);
    assert.equal(await page.locator('[role=progressbar]').count(), 0);
  });
  await test('cancelled decode cannot resurrect GPU after unmount', async page => {
    await page.addInitScript(() => {
      window.pendingDecode = [];
      const decode = HTMLImageElement.prototype.decode;
      HTMLImageElement.prototype.decode = function() { return new Promise(resolve => window.pendingDecode.push(() => decode.call(this).then(resolve))); };
    });
    await page.goto(base);
    await page.waitForFunction(() => window.pendingDecode.length > 0);
    await page.evaluate(() => window.unmount());
    await page.evaluate(() => Promise.all(window.pendingDecode.map(resolve => resolve())));
    await page.waitForTimeout(100);
    assert.equal(await page.locator('img,canvas,[role=progressbar]').count(), 0);
  });
  await test('old-source decode resolution cannot affect new-source reveal', async page => {
    await page.addInitScript(() => {
      window.pendingDecode = [];
      const decode = HTMLImageElement.prototype.decode;
      HTMLImageElement.prototype.decode = function() { return new Promise(resolve => window.pendingDecode.push(() => decode.call(this).then(resolve))); };
    });
    await page.goto(base);
    await page.waitForFunction(() => window.pendingDecode.length > 0);
    await page.evaluate(() => { window.oldDecode = window.pendingDecode.splice(0); window.change(); });
    await page.waitForFunction(() => window.pendingDecode.length > 0);
    await page.evaluate(() => { window.oldDecode.forEach(resolve => resolve()); });
    await page.waitForTimeout(80);
    assert.equal(await page.locator('canvas').evaluate(c => c.style.opacity), '0');
    assert.equal(await page.locator('img').evaluate(i => i.style.opacity), '0');
    await page.evaluate(() => { window.pendingDecode.forEach(resolve => resolve()); });
    await playing(page); await native(page);
  });
  await test('cached image on remount still starts exactly once', async page => {
    await page.goto(base); await native(page);
    await page.reload(); await playing(page); await native(page);
  });
  await test('shader compilation failure uses native', async page => {
    await page.addInitScript(() => { WebGL2RenderingContext.prototype.getShaderParameter = () => false; });
    await page.goto(base); await native(page);
  });
  await test('visibility cancellation never restarts', async page => {
    await page.goto(base); await playing(page);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await native(page);
    await page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, value: false }); document.dispatchEvent(new Event('visibilitychange')); });
    await page.waitForTimeout(100); await native(page);
  });
  await test('intersection entry holds first frame until visible', async page => {
    await page.addInitScript(() => { window.IntersectionObserver = class { constructor(callback) { window.enter = () => callback([{ isIntersecting: true }]); } observe() {} disconnect() {} }; });
    await page.goto(base);
    await page.waitForFunction(() => document.querySelector('canvas')?.width === 160 && !document.querySelector('[role=progressbar]'));
    await page.waitForTimeout(150);
    assert.equal(await page.locator('canvas').evaluate(c => c.style.opacity), '0');
    assert.equal(await page.locator('img').evaluate(i => i.style.opacity), '0');
    await page.evaluate(() => window.enter()); await playing(page); await native(page);
  });
  assert.equal(passed, 18);
  console.log(`${passed} browser tests passed`);
} finally {
  await browser?.close();
  await server.close();
  if (assets.listening) await new Promise((resolve, reject) => assets.close(error => error ? reject(error) : resolve()));
}
