// The card "What’s new" on the organisation's page, drawn from the server's examples (Phase 1.58; design.md 3.6): a line for
// each piece of news, and nothing at all without any.
// Area: space_moves
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

const packages = { react: React, 'react/jsx-runtime': require('react/jsx-runtime') };
const bundle = await build({
  entryPoints: ['src/areas/space_moves/WhatsNew.jsx'],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  write: false,
  logLevel: 'error',
  external: Object.keys(packages),
  plugins: [
    {
      name: 'stand-in',
      setup(b) {
        b.onResolve({ filter: /\/queries$/ }, () => ({ path: 'queries', namespace: 'stand-in' }));
        b.onLoad({ filter: /.*/, namespace: 'stand-in' }, () => ({
          contents: 'export const useMoves = () => ({ data: globalThis.__moves });',
        }));
      },
    },
  ],
});
const loaded = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)((id) => packages[id], loaded, loaded.exports);
const moves = JSON.parse(readFileSync(new URL('./fixtures/space_moves.json', import.meta.url), 'utf8'))[
  'GET /api/space-moves'
];
function card(answer) {
  globalThis.__moves = answer;
  return renderToStaticMarkup(React.createElement(loaded.exports.default));
}

test('it shows a line for each piece of news, with the colleague’s name in bold', () => {
  const shown = card(moves['an admin with news']);
  assert.match(shown, /What’s new/);
  assert.equal(shown.split('<li>').length - 1, 4);
  assert.match(shown, /<strong>Casey Dale<\/strong> brought 10\u00a0classes on 28\u00a0December\./);
});

test('no card without news, before the answer, or when only work with no class was brought', () => {
  const nothing = { news: [{ kind: 'brought', teacher: 'Casey Dale', on: '2026-12-28', count: 0 }] };
  for (const answer of [moves['nothing anywhere'], undefined, nothing]) assert.equal(card(answer), '');
});
