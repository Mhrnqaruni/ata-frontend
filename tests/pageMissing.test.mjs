// A page whose code can't be loaded (Phase 1.71, step 0.6): it stands in the page's place and tries again by itself;
// with the net there it reloads once, never in a loop. And the error page's "Go to Home" leads to the side you're on.
// Area: platform
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { lazyPage } from '../src/services/pageViews.js';

const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// The browser: whether the app's own address answers, the reloads asked for, and this tab's memory.
const browser = { net: true, reloads: 0, kept: new Map() };
globalThis.window = new EventTarget();
window.location = {
  pathname: '/family/children/c1/notebook',
  origin: 'http://app.test',
  reload: () => browser.reloads++,
};
globalThis.location = window.location;
globalThis.sessionStorage = {
  getItem: (key) => browser.kept.get(key) ?? null,
  setItem: (key, value) => browser.kept.set(key, value),
  removeItem: (key) => browser.kept.delete(key),
};
globalThis.fetch = async () => {
  if (!browser.net) throw new TypeError('Failed to fetch');
  return { ok: true };
};

const settle = () => act(async () => new Promise((resolve) => setTimeout(resolve, 20)));
const words = (view) => JSON.stringify(view.toJSON());
async function show(Page) {
  let view;
  await act(async () => {
    view = create(
      React.createElement(React.Suspense, { fallback: 'wait' }, React.createElement(Page, { name: 'Sam' }))
    );
  });
  await settle();
  await settle();
  return view;
}
const later = () => Promise.reject(new TypeError('Failed to fetch dynamically imported module'));

test('with no net the page says so, and comes by itself once the net is back', async () => {
  let gone = true;
  const Page = lazyPage(() => (gone ? later() : Promise.resolve({ default: ({ name }) => `the page for ${name}` })));
  browser.net = false;
  const view = await show(Page);
  assert.match(words(view), /No internet just now\. We'll try again when it's back\./);
  assert.match(words(view), /Try again/);
  [gone, browser.net] = [false, true];
  await act(async () => void window.dispatchEvent(new Event('online')));
  await settle();
  assert.match(words(view), /the page for Sam/);
  assert.equal(browser.reloads, 0);
  await act(async () => view.unmount());
});

test('with the net there, a part that is gone reloads the page once and never again', async () => {
  const Page = lazyPage(() => later());
  Object.assign(browser, { net: true, reloads: 0 });
  let reports = 0;
  window.reportError = () => (reports += 1);
  const first = await show(Page);
  assert.equal(browser.reloads, 1);
  await act(async () => first.unmount());
  const second = await show(Page); // as after that reload: the same tab remembers it
  await act(async () => new Promise((resolve) => setTimeout(resolve, 1100))); // past the first quick try
  assert.equal(browser.reloads, 1);
  assert.equal(reports, 1); // our logs hear of it once, not at every try
  assert.match(words(second), /This page didn't open\. Please try again\./);
  await act(async () => second.unmount());
});

test('a page whose styles failed is not put up without them: it reloads', async () => {
  let calls = 0;
  const Page = lazyPage(() => {
    calls += 1;
    return calls === 1 ? Promise.reject(new Error('Unable to preload CSS for /assets/a.css')) : Promise.resolve({});
  });
  Object.assign(browser, { net: true, reloads: 0 });
  const view = await show(Page);
  assert.equal(calls, 1); // Vite would skip the styles on a second try in this document
  assert.equal(browser.reloads, 1);
  await act(async () => view.unmount());
});

// The error page, with its theme, icons and report stood in for.
const standIns = {
  '@mui/material': `export const [Box, Button, Container, Paper, Typography, ThemeProvider, CssBaseline] =
    ['Box', 'Button', 'Container', 'Paper', 'Typography', 'ThemeProvider', 'CssBaseline'];`,
  theme: 'export const getTheme = () => ({});',
  ErrorOutline: 'export default () => null;',
  ErrorReference: 'export default () => null;',
  clientErrors: 'export const describeError = String; export const reportClientError = () => null;',
};
const bundle = await build({
  entryPoints: ['src/components/common/ErrorBoundary.jsx'],
  bundle: true,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  write: false,
  logLevel: 'error',
  external: ['react', 'react/jsx-runtime'],
  define: { 'process.env.NODE_ENV': '"production"' },
  plugins: [
    {
      name: 'stand-ins',
      setup(build) {
        build.onResolve({ filter: /^@mui\/|theme\/theme$|ErrorReference$|clientErrors$/ }, (args) => ({
          path: args.path === '@mui/material' ? args.path : args.path.split('/').pop(),
          namespace: 'stand-in',
        }));
        build.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({ contents: standIns[args.path] }));
      },
    },
  ],
});
const boundary = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)(require, boundary, boundary.exports);

test('Go to Home leads to the side the person is on', async () => {
  const Broken = () => {
    throw new Error('broken');
  };
  const goHome = async (pathname, side) => {
    browser.kept.clear();
    if (side) browser.kept.set('mst.side', side);
    Object.assign(window.location, { pathname, href: '' });
    let view;
    await act(async () => {
      view = create(React.createElement(boundary.exports.default, null, React.createElement(Broken)));
    });
    const home = view.root.findAll((node) => node.type === 'Button')[0];
    await act(async () => home.props.onClick());
    return window.location.href;
  };
  const { error } = console;
  console.error = () => {};
  try {
    assert.equal(await goHome('/family/children/c1/notebook'), '/family');
    assert.equal(await goHome('/settings', 'parent'), '/family');
    assert.equal(await goHome('/classes'), '/');
    assert.equal(await goHome('/classes', 'teacher'), '/');
  } finally {
    console.error = error;
  }
});

test('parent mode loads nothing later without a word for when it doesn’t come: lazyPage(), or a catch() of its own', () => {
  const area = new URL('../src/areas/family/', import.meta.url);
  for (const name of readdirSync(area, { recursive: true }).filter((file) => /\.jsx?$/.test(file))) {
    const source = readFileSync(new URL(name, area), 'utf8');
    const seenTo = /lazyPage\(\(\) => import\(|\bimport\('[^']+'\)\.catch\(/g;
    assert.doesNotMatch(source.replace(seenTo, ''), /\bimport\(/, name);
  }
});
