// The owner overview's tiles (Phase 1.54, lane F, D9): a tile's change on the previous period says "No full
// comparison yet" while records are incomplete, even when its previous value is unknown, as the cost's is.
// Area: owner
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

// StatTile.jsx as written, with React's JSX runtime, the router's Link and MUI's Tooltip as stand-ins: only the change
// words (changeOf) are under test, and nothing here draws.
const bundle = await build({
  entryPoints: ['src/areas/owner/components/StatTile.jsx'],
  bundle: true,
  format: 'esm',
  platform: 'node',
  jsx: 'automatic',
  write: false,
  logLevel: 'error',
  plugins: [
    {
      name: 'stand-ins',
      setup(b) {
        b.onResolve({ filter: /^(react\/jsx-runtime|react-router-dom|@mui\/material)$/ }, (args) => ({
          path: args.path,
          namespace: 'stand-in',
        }));
        b.onLoad({ filter: /.*/, namespace: 'stand-in' }, () => ({
          contents: 'export const Fragment = null, Link = null, Tooltip = null, jsx = null, jsxs = null;',
        }));
      },
    },
  ],
});
const { changeOf } = await import(`data:text/javascript,${encodeURIComponent(bundle.outputFiles[0].text)}`);

// A previous period that starts before records are complete, and one that starts after.
const early = { previousStart: '2026-11-01', completeFrom: '2026-11-10', period: 'month' };
const full = { previousStart: '2026-11-15', completeFrom: '2026-11-10', period: 'month' };

test('a previous period that starts before records are complete says so, with or without a previous value (D9)', () => {
  assert.equal(changeOf(5, 3, early).text, 'No full comparison yet');
  assert.equal(changeOf(5, null, { ...early, percent: true }).text, 'No full comparison yet', "the cost tile's case");
  assert.equal(changeOf(5, undefined, { ...full, completeFrom: null }).text, 'No full comparison yet');
});

test('with complete records a tile shows its change, and none when its previous value is unknown', () => {
  assert.equal(changeOf(5, 3, full).text, '↑ 2');
  assert.equal(changeOf(2, 5, full).text, '↓ 3');
  assert.equal(changeOf(5, 5, full).text, 'Same');
  assert.equal(changeOf(6, 5, { ...full, percent: true }).text, '↑ 20%');
  assert.equal(changeOf(5, null, full), null);
  assert.equal(changeOf(5, undefined, { ...full, percent: true }), null);
});
