// restore()'s replies (Phase 1.69 S5.1; SOT-5 item 2 and test 4, R2-Q41), through the real API client, auth service
// and watch: a 401 or a 403 signs out; no reply, a 429 or a 5xx keeps the sign-in and asks again; anything else stops.
// Area: identity
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import React from 'react';
import Renderer, { act } from 'react-test-renderer';
import { MemoryRouter } from 'react-router-dom';
import { AxiosError, CanceledError } from 'axios';

globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const API = 'https://api.example.org';
const NOW = Date.parse('2026-12-21T15:00:00.000Z');

// The browser: storage, the window and its address, and the network. The API's /api/health answers only while
// net.apiUp; every other address (the app's own, the error reports) always answers.
const storage = new Map();
const keep = (map) => ({
  getItem: (key) => map.get(key) ?? null,
  setItem: (key, value) => map.set(key, String(value)),
  removeItem: (key) => map.delete(key),
});
const define = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
define('localStorage', keep(storage));
define('sessionStorage', keep(new Map()));
define('window', new EventTarget());
window.location = { pathname: '/classes', search: '', href: '', origin: 'https://app.example.org' };
define('location', window.location);
define('navigator', { onLine: true });
define('BroadcastChannel', undefined);
const net = { apiUp: false };
define('fetch', async (url) => {
  if (String(url).startsWith(`${API}/api/health`) && !net.apiUp) throw new TypeError('Failed to fetch');
  return { ok: true, status: 200, json: async () => ({}) };
});

const dir = await mkdtemp(path.join(process.cwd(), '.restore-test-'));
const output = path.join(dir, 'runtime.mjs');
await build({
  stdin: {
    contents: `export { default as api } from './src/services/api.js';
export { AuthProvider, useAuth } from './src/hooks/useAuth.jsx';
export * as watch from './src/services/serverWatch.js';`,
    resolveDir: process.cwd(),
    loader: 'jsx',
  },
  bundle: true,
  packages: 'external',
  platform: 'node',
  format: 'esm',
  outfile: output,
  logLevel: 'error',
  define: { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify(API) },
});
after(() => rm(dir, { recursive: true, force: true }));
let loads = 0;
const fresh = () => import(`${pathToFileURL(output).href}?load=${(loads += 1)}`); // each opening gets its own modules

const flush = async () => {
  for (let i = 0; i < 20; i += 1) await new Promise((resolve) => setImmediate(resolve)); // setImmediate isn't faked
};
// A fake clock, and Math.random at 0.5, so each try comes 5 s after the last and the refresh 5 s after the API answers.
function setUp(t) {
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: NOW });
  t.mock.method(Math, 'random', () => 0.5);
  t.mock.method(console, 'error', () => {}); // getMe logs each failure for the developer,
  t.mock.method(console, 'warn', () => {}); // and the API client each 401
  return async (ms) => {
    for (let gone = 0; gone < ms; gone += 1000) {
      await act(async () => (t.mock.timers.tick(Math.min(1000, ms - gone)), await flush()));
    }
  };
}

// The app opened, or reloaded, with a stored sign-in. /api/auth/me gives `reply` until net.apiUp, then the user.
async function openApp(reply) {
  storage.clear();
  storage.set('authToken', 'synthetic-token');
  net.apiUp = reply === null;
  const { api, AuthProvider, useAuth, watch } = await fresh();
  let calls = 0;
  api.defaults.adapter = (config) => {
    calls += 1;
    if (net.apiUp)
      return Promise.resolve({ config, data: { id: 'teacher-1' }, status: 200, statusText: 'OK', headers: {} });
    return reply(config);
  };
  const seen = {};
  function Probe() {
    const { user, isAuthLoading } = useAuth();
    Object.assign(seen, { user: user?.id ?? null, loading: isAuthLoading });
    return null;
  }
  let tree;
  await act(async () => {
    const app = React.createElement(AuthProvider, null, React.createElement(Probe));
    tree = Renderer.create(React.createElement(MemoryRouter, null, app));
    await flush();
  });
  return {
    now: () => ({ ...seen, token: storage.get('authToken') ?? null, calls, shown: watch.getWatch().cause }),
    close: () => act(async () => tree.unmount()),
    api,
  };
}

// /api/auth/me's replies, as axios gives them to the API client.
const nginx = (status, words) =>
  `<html><head><title>${status} ${words}</title></head><body><center><h1>${status} ${words}</h1></center><hr><center>nginx</center></body></html>`;
const refused = (status, data) => (config) =>
  Promise.reject(
    new AxiosError(
      `Request failed with status code ${status}`,
      status >= 500 ? 'ERR_BAD_RESPONSE' : 'ERR_BAD_REQUEST',
      config,
      {},
      { status, statusText: '', data, headers: {}, config }
    )
  );
const unanswered = (code, message) => (config) => Promise.reject(new AxiosError(message, code, config, {}));
const signedIn = { user: 'teacher-1', loading: false, token: 'synthetic-token' };

test('restore(): a 200 signs in, as before', async (t) => {
  setUp(t);
  const app = await openApp(null);
  assert.deepEqual(app.now(), { ...signedIn, calls: 1, shown: null });
  await app.close();
});

test('restore(): a 401 or a 403 signs out at once, because the sign-in itself is bad', async (t) => {
  const wait = setUp(t);
  for (const [status, detail] of [
    [401, 'Could not validate credentials'],
    [403, 'Inactive user'],
  ]) {
    const app = await openApp(refused(status, { detail }));
    assert.deepEqual(app.now(), { user: null, loading: false, token: null, calls: 1, shown: null }, `${status}`);
    await wait(20000);
    assert.equal(app.now().calls, 1, `${status}: never asked again`);
    await app.close();
  }
});

test('restore(): no reply, a 429 or a 5xx keeps the sign-in, waits as loading and asks again until it answers', async (t) => {
  const wait = setUp(t);
  const cases = [
    ['no reply', unanswered('ERR_NETWORK', 'Network Error'), 'down'],
    ['a timeout', unanswered('ECONNABORTED', 'timeout of 150000ms exceeded'), 'down'],
    ['nginx’s 502', refused(502, nginx(502, 'Bad Gateway')), 'down'],
    ['the release gate’s 503', refused(503, nginx(503, 'Service Temporarily Unavailable')), 'down'],
    ['nginx’s 504', refused(504, nginx(504, 'Gateway Time-out')), 'down'],
    ['the app’s own busy 503', refused(503, { detail: 'The server is busy. Try again in a moment.' }), null],
    ['a 500', refused(500, { detail: 'Internal Server Error' }), null],
    ['a 429', refused(429, { error: 'Rate limit exceeded: 30 per 1 minute' }), null],
  ];
  for (const [name, reply, shown] of cases) {
    const app = await openApp(reply);
    const waiting = { user: null, loading: true, token: 'synthetic-token', calls: 1, shown };
    assert.deepEqual(app.now(), waiting, `${name}: the page waits as loading, under "back shortly" when it's down`);
    await wait(4000);
    assert.deepEqual(app.now(), waiting, `${name}: the next try comes about 5 s on`);
    net.apiUp = true;
    await wait(16000);
    assert.deepEqual(app.now(), { ...signedIn, calls: 2, shown: null }, `${name}: signed in once it answers`);
    await app.close();
  }
});

test('restore(): any other reply, or a cancel, keeps the token and stops', async (t) => {
  const wait = setUp(t);
  for (const [name, reply] of [
    ['a 404', refused(404, { detail: 'Not Found' })],
    ['a cancel', (config) => Promise.reject(new CanceledError(undefined, undefined, config))],
  ]) {
    const app = await openApp(reply);
    assert.deepEqual(app.now(), { user: null, loading: false, token: 'synthetic-token', calls: 1, shown: null }, name);
    await wait(20000);
    assert.equal(app.now().calls, 1, `${name}: never asked again`);
    await app.close();
  }
});

test('a wrong password typed inside the app doesn’t end the sign-in that is open (Phase 1.71)', async (t) => {
  setUp(t);
  const app = await openApp(null);
  const sent = [];
  app.api.defaults.adapter = (config) => {
    sent.push(config.headers.Authorization ?? null);
    return refused(401, { detail: 'Incorrect email or password' })(config);
  };
  await act(async () => {
    await assert.rejects(app.api.post('/api/auth/token', 'username=a'), (error) => error.response.status === 401);
    await flush();
  });
  assert.deepEqual(app.now(), { ...signedIn, calls: 1, shown: null }, 'still signed in');
  assert.deepEqual(sent, [null], 'signing in sends no kept sign-in along');
  await app.close();
});

test('restore(): asking again stops when the app closes, or when another tab signs out', async (t) => {
  const wait = setUp(t);
  const closed = await openApp(unanswered('ERR_NETWORK', 'Network Error'));
  await closed.close();
  net.apiUp = true;
  await wait(30000);
  assert.equal(closed.now().calls, 1);

  const app = await openApp(unanswered('ERR_NETWORK', 'Network Error'));
  storage.delete('authToken');
  await act(async () => {
    window.dispatchEvent(Object.assign(new Event('storage'), { key: 'authToken' }));
    await flush();
  });
  net.apiUp = true;
  await wait(30000);
  assert.deepEqual(
    app.now(),
    { user: null, loading: false, token: null, calls: 1, shown: null },
    'its sign-out stands'
  );
  await app.close();
});
