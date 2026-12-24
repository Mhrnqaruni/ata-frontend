// The arrow on top of an inner page (Phase 1.71's follow-up, C7): its words, and how many steps it goes back when the page
// it leads to lies further below. And what the line says when there's no internet.
// Area: family
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import React from 'react';
import { act, create } from 'react-test-renderer';
import { MemoryRouter, useLocation } from 'react-router-dom';

const require = createRequire(import.meta.url);
// What stands around the frame, by the end of its address: nothing of it matters here.
const AROUND = {
  useThemeMode: "export const useThemeMode = () => ({ mode: 'light' });",
  serverWatch: 'export const useServerWatch = () => ({ cause: globalThis.internet });',
  useFamily:
    "const child = { id: 'c1', displayName: 'Kai' }; export const useFamily = () => ({ child, children: [child] });",
};
const bundle = await build({
  entryPoints: ['src/areas/family/ui/Frame.jsx'],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  write: false,
  external: ['react', 'react/jsx-runtime', 'react-router-dom'],
  loader: { '.png': 'empty', '.css': 'empty' },
  plugins: [
    {
      name: 'around',
      setup(b) {
        b.onResolve({ filter: /^@mui\/icons-material\// }, (args) => ({ path: args.path, namespace: 'icon' }));
        b.onLoad({ filter: /.*/, namespace: 'icon' }, () => ({ contents: 'export default "icon";' }));
        b.onResolve({ filter: /\/(useThemeMode|serverWatch|useFamily)$/ }, (args) => ({
          path: args.path.split('/').pop(),
          namespace: 'around',
        }));
        b.onLoad({ filter: /.*/, namespace: 'around' }, (args) => ({ contents: AROUND[args.path] }));
      },
    },
  ],
});
const page = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(require, page, page.exports);
const { InnerPage } = page.exports;

const h = React.createElement;
let place;
const Place = () => ((place = useLocation().pathname), null);

/** The page on top of four others, with `state` in its place in the browser's history. */
async function shown(state, props = {}) {
  let view;
  const initialEntries = ['/home', '/test', '/questions', '/hand-in', { pathname: '/question', state }];
  await act(async () => {
    view = create(h(MemoryRouter, { initialEntries }, h(InnerPage, props), h(Place)));
  });
  const arrow = view.root.find((node) => node.type === 'a' && node.props['data-mst'] === 'back');
  const event = { button: 0, defaultPrevented: false, preventDefault: () => (event.defaultPrevented = true) };
  return {
    words: arrow.findByProps({ dir: 'auto' }).props.children,
    press: () => act(async () => arrow.props.onClick(event)),
    line: () => view.root.findByProps({ className: 'pa-offline' }).props.children,
  };
}

test('the arrow goes back as many steps as the page it names lies below', async () => {
  for (const [listBelow, there] of [
    [true, '/hand-in'],
    [1, '/hand-in'],
    [3, '/test'],
  ]) {
    const { press } = await shown({ listBelow });
    await press();
    assert.equal(place, there, String(listBelow));
  }
});

test('its words: the place it belongs to, "Back" to another address, or the page’s own', async () => {
  assert.equal((await shown(null)).words, 'Home');
  assert.equal((await shown(null, { backTo: '/test' })).words, 'Back');
  assert.equal((await shown(null, { backTo: '/test', backWords: 'Stop for now' })).words, 'Stop for now');
});

test('without internet a page may say its own words', async () => {
  assert.equal((await shown(null)).line(), null);
  globalThis.internet = 'offline';
  assert.equal((await shown(null)).line(), 'No internet just now. You can read what’s here.');
  assert.equal((await shown(null, { offline: 'You can go on.' })).line(), 'You can go on.');
  globalThis.internet = null;
});
