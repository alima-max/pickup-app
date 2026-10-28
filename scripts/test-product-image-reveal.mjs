import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import ts from 'typescript';

const source = await readFile(new URL('../src/lib/product-image-reveal.ts', import.meta.url), 'utf8');
// The timing module is self-contained; no loader, tsx, or generated files needed.
const parsed = ts.createSourceFile('product-image-reveal.ts', source, ts.ScriptTarget.Latest, true);
assert.ok(!parsed.statements.some(statement => ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement) && statement.moduleSpecifier), 'timing module must have no imports or re-exports');
const { outputText, diagnostics } = ts.transpileModule(source, {
  fileName: 'product-image-reveal.ts', reportDiagnostics: true,
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ESNext },
});
assert.deepEqual(diagnostics, []);
const { REVEAL_SECONDS, REFRACTION, revealAt, revealEase } = await import(`data:text/javascript;charset=utf-8,${encodeURIComponent(outputText)}`);
const near = (actual, expected, tolerance = 1e-8) => assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} != ${expected}`);

assert.equal(REVEAL_SECONDS, 1.15);
assert.deepEqual(revealAt(0), { opacity: 0, amount: -220, dispersion: 0.01 });
assert.deepEqual(revealAt(-1), revealAt(0));
for (const seconds of [0, 0.03, 0.06, 0.119999, 0.12]) {
  assert.equal(revealAt(seconds).amount, -220);
  assert.equal(revealAt(seconds).dispersion, 0.01);
}
assert.equal(revealAt(0.24).opacity, 1);
assert.equal(revealAt(1).dispersion, 0);
near(revealAt(1.15).amount, 0);
assert.deepEqual(revealAt(20), revealAt(1.15));
assert.ok(revealAt(0.239).opacity < 1);
assert.ok(revealAt(0.999).dispersion > 0);
assert.ok(revealAt(1.149).amount < 0);
assert.equal(REFRACTION.angle, -Math.PI / 4);
near(REFRACTION.size, 99.96799850463867);
assert.equal(REFRACTION.seamlessness, 0.001);
assert.equal(revealEase(-1), 0);
assert.equal(revealEase(2), 1);

// Independently parameterize the Bezier curve to check X inversion and timing.
for (const t of [0, 0.001, 0.1, 0.3, 0.5, 0.9, 1]) {
  const x = 1.74 * (1 - t) * t * t + t ** 3;
  const y = 3 * (1 - t) * t * t + t ** 3;
  near(revealEase(x), y);
  near(revealAt(x * 0.24).opacity, y);
  // The 32-step inverse's error is amplified by the 220px amount mapping.
  near(revealAt(0.12 + x * 1.03).amount, -220 * (1 - y), 1e-7);
  near(revealAt(0.12 + x * 0.88).dispersion, 0.01 * (1 - y));
}
for (let i = 1; i <= 2000; i++) {
  const previous = revealAt((i - 1) / 1000);
  const current = revealAt(i / 1000);
  assert.ok(current.opacity >= previous.opacity && current.opacity <= 1);
  assert.ok(current.amount >= previous.amount && current.amount <= 0);
  assert.ok(current.dispersion <= previous.dispersion && current.dispersion >= 0);
}
console.log('PASS timeline, holds, endpoints, host mappings, easing X inversion and monotonicity');
