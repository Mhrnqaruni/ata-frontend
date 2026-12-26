// Every parent page begins at its top (Phase 1.71): one that's opened by a press, and one that takes another's place at
// the same address. An address that names a part of its page begins there (#717). After "Back" nothing moves, because
// the browser finds the old place by itself.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import React, { useState } from 'react';
import { act, create } from 'react-test-renderer';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';

const require = createRequire(import.meta.url);
const bundle = await build({
  entryPoints: ['src/areas/family/ui/parts.jsx'],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  write: false,
  external: ['react', 'react/jsx-runtime', 'react-router-dom'],
  plugins: [
    {
      name: 'icons',
      setup(b) {
        b.onResolve({ filter: /^@mui\/icons-material\// }, (args) => ({ path: args.path, namespace: 'icon' }));
        b.onLoad({ filter: /.*/, namespace: 'icon' }, () => ({ contents: 'export default "icon";' }));
      },
    },
  ],
});
const page = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(require, page, page.exports);
const { Title } = page.exports;

const h = React.createElement;
const tops = [];
globalThis.window = { scrollTo: (...place) => tops.push(place.join()) };
const settings = { switch: { scrollIntoView: () => tops.push('its part') } };
globalThis.document = { title: '', getElementById: (id) => settings[id] ?? null };

let go; // the router's own way from page to page
let finish; // the check is ready: its result takes the waiting page's place
const Home = () => ((go = useNavigate()), h(Title, null, 'What does Kai need?'));
function Check() {
  const [ready, setReady] = useState(false);
  finish = () => setReady(true);
  return ready ? h(Title, { key: 'result' }, '3 of 5 are right') : h(Title, { key: 'wait' }, 'We’re checking it');
}

test('a press and a result open at the top, "Switch to school" at its part; "Back" is the browser’s', async () => {
  const app = h(
    MemoryRouter,
    null,
    h(
      Routes,
      null,
      h(Route, { path: '/', element: h(Home) }),
      h(Route, { path: '/check', element: h(Check) }),
      h(Route, { path: '/settings', element: h(Title, null, 'Settings') })
    )
  );
  let view;
  const moved = async (step) => {
    tops.length = 0;
    await act(async () => step());
    return tops.join(' ');
  };
  const nodes = { createNodeMock: () => ({ focus() {} }) };
  assert.equal(await moved(() => (view = create(app, nodes))), '', 'the first page after a load');
  assert.equal(await moved(() => go('/check')), '0,0', 'a page that a press opens');
  assert.equal(await moved(() => finish()), '0,0', 'the result in the waiting page’s place');
  assert.equal(await moved(() => go(-1)), '', '"Back" to Home');
  assert.equal(await moved(() => go(1)), '', 'and forward again');
  assert.equal(await moved(() => finish()), '0,0', 'also there, the result begins at its top');
  await moved(() => go('/'));
  assert.equal(await moved(() => go('/settings#switch')), 'its part', 'the part that the address names');
  await moved(() => go('/'));
  assert.equal(await moved(() => go('/settings#gone')), '0,0', 'a part that isn’t there');
  await act(async () => view.unmount());
});
