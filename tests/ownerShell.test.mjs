// The admin panel's frame on a phone (Phase 1.69, S2.2's page check, finding 11): below 600 px the menu starts
// collapsed until the owner chooses, a saved choice still wins, and on a computer it starts open as before.
// Area: owner
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import React from 'react';
import ReactDOMServer from 'react-dom/server';

// The real shell with MUI, the router and the theme bundled, sharing this React; the owner API is a stand-in.
const dir = await mkdtemp(path.join(process.cwd(), '.owner-shell-test-'));
after(() => rm(dir, { recursive: true, force: true }));
const outfile = path.join(dir, 'runtime.mjs');
await build({
  stdin: {
    contents: `export { default as OwnerShell } from './src/areas/owner/shell/OwnerShell.jsx';
export { ThemeModeProvider } from './src/hooks/useThemeMode.jsx';
export { MemoryRouter } from 'react-router-dom';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  jsx: 'automatic',
  mainFields: ['module', 'main'],
  external: ['react', 'react-dom', 'react/*', 'react-dom/*'],
  loader: { '.css': 'empty', '.png': 'empty' },
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  plugins: [
    {
      name: 'stand-ins',
      setup(b) {
        // Each icon's own file is CommonJS, which Node's rules import as an object; its ESM copy is the component.
        b.onResolve({ filter: /^@mui\/icons-material\/\w+$/ }, ({ path: icon, kind, resolveDir }) =>
          b.resolve(icon.replace('icons-material/', 'icons-material/esm/'), { kind, resolveDir })
        );
        b.onResolve({ filter: /(^|\/)ownerApi$/ }, () => ({ path: 'ownerApi', namespace: 'stand-in' }));
        b.onLoad({ filter: /.*/, namespace: 'stand-in' }, () => ({
          contents:
            'export const ownerGet = () => new Promise(() => {}); export const ownerSend = ownerGet; ' +
            'export const signOut = ownerGet;',
        }));
      },
    },
  ],
  outfile,
  logLevel: 'error',
});
const { OwnerShell, ThemeModeProvider, MemoryRouter } = await import(pathToFileURL(outfile));

// React says layout effects (the sidebar's, the router's) don't run in a render to text: true, and expected here.
const report = console.error;
console.error = (...args) => (/useLayoutEffect does nothing on the server/.test(args[0]) ? null : report(...args));

const h = React.createElement;
// The menu's state on its first render, in a window this wide, with this saved choice (null: none yet). The browser's
// storage and media query are stand-ins for this render only.
function startsCollapsed(width, saved) {
  const store = new Map(saved === null ? [] : [['mst.owner.nav.collapsed', saved]]);
  globalThis.localStorage = { getItem: (key) => (store.has(key) ? store.get(key) : null), setItem: () => {} };
  globalThis.window = { matchMedia: (query) => ({ matches: query === '(max-width: 599px)' && width <= 599 }) };
  try {
    const shell = h(ThemeModeProvider, null, h(OwnerShell));
    const markup = ReactDOMServer.renderToStaticMarkup(h(MemoryRouter, { initialEntries: ['/owner'] }, shell));
    return markup.match(/<aside class="owner-aside" data-collapsed="(\w+)"/)[1];
  } finally {
    delete globalThis.localStorage;
    delete globalThis.window;
  }
}

test('on a phone the menu starts collapsed until the owner chooses, and a saved choice still wins', () => {
  assert.equal(startsCollapsed(390, null), 'true', 'nothing saved: the page gets the width');
  assert.equal(startsCollapsed(390, '0'), 'false', 'the owner opened it: it stays open');
  assert.equal(startsCollapsed(390, '1'), 'true');
});

test('on a computer the menu starts open as before, unless the owner collapsed it', () => {
  assert.equal(startsCollapsed(1440, null), 'false');
  assert.equal(startsCollapsed(1440, '1'), 'true');
  assert.equal(startsCollapsed(1440, '0'), 'false');
});
