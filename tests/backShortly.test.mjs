// "Back shortly" (Phase 1.69 S5.1; SOT-5 item 2 and tests 1, 5 and 6; design.md §3.4, §4, §5): what starts a health
// check, when the dialog shows, down or offline, its polls and their jitter, the refresh once the API answers, the
// dialog's words in each space, the owner's client, and the pupil's live room. fetch, the clock, MUI, axios and the
// room's socket are stand-ins. (The teacher's client and restore() are in restoreSignIn.test.mjs.)
// Area: platform
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { build } from 'esbuild';

const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

const API = 'https://api.example.org';
const NOW = Date.parse('2026-12-21T15:00:00.000Z');

// The browser: the page's address, the reduced-motion setting, storage, the network and the window's events.
const screen = { path: '/', reduced: false };
const storage = {};
const net = { api: 'gone', app: 'up', calls: [] };
const define = (name, value) => Object.defineProperty(globalThis, name, { value, configurable: true, writable: true });
define('location', { origin: 'https://app.example.org' });
define('navigator', { onLine: true });
define('window', new EventTarget());
define('localStorage', {
  getItem: (key) => storage[key] ?? null,
  setItem: (key, value) => (storage[key] = String(value)),
  removeItem: (key) => delete storage[key],
});
// The API's /api/health and the app's own address: 'up' answers 200, 'refusing' 503, 'gone' never answers.
define('fetch', async (url, init = {}) => {
  const target = url.startsWith(`${API}/api/health`) ? 'api' : url === 'https://app.example.org/' ? 'app' : url;
  net.calls.push({ target, at: Date.now(), method: init.method || 'GET', cache: init.cache });
  if (net[target] === 'gone') throw new TypeError('Failed to fetch');
  return { ok: net[target] === 'up', status: net[target] === 'up' ? 200 : 503 };
});

const mui = { useMediaQuery: (query) => query.includes('reduced-motion') && screen.reduced };
for (const name of ['Box', 'Button', 'CircularProgress', 'Dialog', 'DialogContent', 'Paper', 'Typography']) {
  mui[name] = name;
}
// The owner panel's axios client keeps its interceptors here, so a test can hand its error handler a failure.
const owner = {};
const axios = {
  create: () => ({
    interceptors: {
      request: { use: () => {} },
      response: { use: (answered, failed) => Object.assign(owner, { answered, failed }) },
    },
  }),
  isCancel: (error) => Boolean(error?.__CANCEL__),
};
const packages = {
  axios,
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': mui,
  '@mui/material/styles': { keyframes: () => 'keyframes' },
  'react-router-dom': { useLocation: () => ({ pathname: screen.path }) },
};
// Stand-ins, by the name a file imports them by: the query cache records the refreshes, the owner's token is
// globalThis.ownerTokenValue, and the pupil's room socket is globalThis.pupil.
const element = (name) => `import { createElement } from 'react'; export default (p) => createElement('${name}', p);`;
const STAND_INS = {
  queryCache:
    'export const queryClient = { refetchQueries: async (filter) => { globalThis.refetched.push(filter); } };',
  ownerSession: `export const ownerToken = () => globalThis.ownerTokenValue ?? null;
export const clearOwnerSession = () => {};
export const saveOwnerSession = () => {};`,
  clientErrors: 'export const newRequestId = () => "ref-1"; export const reportClientError = () => {};',
  pageElements: 'export const startApiCall = () => null; export const finishApiCall = () => {};',
  usePupilRoom: 'export const usePupilRoom = () => [globalThis.pupil.state, globalThis.pupil.connected, () => {}];',
  api: 'export const getLiveResponse = async () => ({});',
};
for (const name of ['PlayFrame', 'LiveClosed', 'LiveEnd', 'LiveQuestion']) STAND_INS[name] = element(name);
const STANDING_IN = new RegExp(`/(${Object.keys(STAND_INS).join('|')})(\\.jsx?)?$`);

const bundle = await build({
  stdin: {
    contents: `export * as watch from './src/services/serverWatch.js';
export { default as BackShortly, BACK_SHORTLY } from './src/components/common/BackShortly.jsx';
export { default as LiveRoom } from './src/areas/quizzes/play/LiveRoom.jsx';
import './src/areas/owner/ownerApi.js';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  write: false,
  logLevel: 'error',
  define: { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify(API) },
  external: Object.keys(packages),
  plugins: [
    {
      name: 'stand-ins',
      setup(b) {
        b.onResolve({ filter: /^@mui\/icons-material\// }, (args) => ({ path: args.path, namespace: 'icon' }));
        b.onLoad({ filter: /.*/, namespace: 'icon' }, (args) => ({
          contents: `export default ${JSON.stringify(args.path.split('/').pop())};`,
        }));
        b.onResolve({ filter: STANDING_IN }, (args) => ({
          path: args.path.match(STANDING_IN)[1],
          namespace: 'stand-in',
        }));
        b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({
          contents: STAND_INS[args.path],
          resolveDir: process.cwd(),
        }));
      },
    },
  ],
});
const code = bundle.outputFiles[0].text;

// Each test gets fresh modules (the watch keeps its state in its module), a fake clock at NOW, Math.random at 0.5
// (no jitter: 5 s polls, a 5 s refresh) and a clean network: the API not answering, the app's address answering.
const mounted = [];
async function start(t) {
  await act(async () => mounted.splice(0).forEach((view) => view.unmount()));
  t.mock.timers.reset();
  t.mock.timers.enable({ apis: ['setTimeout', 'Date'], now: NOW });
  const random = t.mock.method(Math, 'random', () => 0.5);
  Object.assign(net, { api: 'gone', app: 'up', calls: [] });
  Object.assign(screen, { path: '/', reduced: false });
  globalThis.navigator.onLine = true;
  globalThis.refetched = [];
  globalThis.ownerTokenValue = null;
  for (const key of Object.keys(storage)) delete storage[key];
  const loaded = { exports: {} };
  new Function('require', 'module', 'exports', code)((id) => packages[id], loaded, loaded.exports);
  return { ...loaded.exports, random };
}
const flush = async () => {
  for (let i = 0; i < 20; i += 1) await new Promise((resolve) => setImmediate(resolve)); // setImmediate isn't faked
};
const pass = (t, ms) => act(async () => (t.mock.timers.tick(ms), await flush()));
const asked = (target = 'api') =>
  net.calls.filter((call) => call.target === target).map((call) => Math.round(call.at - NOW) / 1000);

// axios's failures, as the API clients' error handlers get them.
const HTML = '<html><body><center><h1>502 Bad Gateway</h1></center><hr><center>nginx</center></body></html>';
const noReply = (code = 'ERR_NETWORK') => Object.assign(new Error('Network Error'), { isAxiosError: true, code });
const failed = (status, data) =>
  Object.assign(new Error(`Request failed with status code ${status}`), {
    isAxiosError: true,
    code: status >= 500 ? 'ERR_BAD_RESPONSE' : 'ERR_BAD_REQUEST',
    response: { status, data },
  });

// design.md §5, exactly.
const W = {
  title: 'MySmartTeach will be back shortly',
  body: "It isn't available right now, usually because it's restarting. This page will carry on by itself when it's back.",
  signedIn: "You're still signed in.",
  checking: 'Checking again…',
  longWait: 'This is taking longer than usual. You can leave this page open, or come back later.',
  offlineTitle: "You're offline",
  offlineBody: "Check your Wi-Fi or mobile data. This page will carry on by itself when you're back online.",
};

test('what can mean MySmartTeach is down: no reply, or a 502, 503 or 504 that isn’t the app’s own JSON reply', async (t) => {
  const { watch } = await start(t);
  const cases = [
    ['no reply', noReply(), true],
    ['a timeout', noReply('ECONNABORTED'), true],
    ['nginx’s 502', failed(502, HTML), true],
    ['the release gate’s plain 503', failed(503, HTML), true],
    ['nginx’s 504', failed(504, HTML), true],
    ['an empty 503', failed(503, ''), true],
    ['the app’s "still processing" 503', failed(503, { detail: 'This action is still processing.' }), false],
    ['the app’s helper_down 503', failed(503, { detail: 'The helper is down.', code: 'helper_down' }), false],
    ['the app’s AI budget 503', failed(503, { detail: 'The AI budget is used up.', code: 'AI_BUDGET' }), false],
    ['the app’s own 502', failed(502, { detail: 'The AI service failed.' }), false],
    ['a 500', failed(500, { detail: 'Internal Server Error' }), false],
    ['a 429', failed(429, { error: 'Rate limit exceeded' }), false],
    ['a 401', failed(401, { detail: 'Could not validate credentials' }), false],
    ['a cancel', noReply('ERR_CANCELED'), false],
    ['not a call', new Error('Storage is blocked'), false],
  ];
  const seen = cases.map(([name, error]) => [name, watch.looksDown(error)]);
  assert.deepEqual(
    seen,
    cases.map(([name, , down]) => [name, down])
  );
});

test('one failed call on its own never shows it: the health check answers, and the app’s own 503 asks nothing', async (t) => {
  const { watch } = await start(t);
  net.api = 'up';
  watch.noteFailure(noReply());
  await flush();
  assert.deepEqual(watch.getWatch(), { cause: null, since: null });
  assert.deepEqual(
    net.calls.map(({ target, method, cache }) => [target, method, cache]),
    [['api', 'GET', 'no-store']]
  );
  watch.noteFailure(failed(503, { detail: 'The helper is down.', code: 'helper_down' }));
  watch.noteFailure(failed(500, { detail: 'Internal Server Error' }));
  await flush();
  assert.equal(net.calls.length, 1, 'no health check for the app’s own replies');
});

test('a failed call, then a failed health check: "back shortly"; one check at a time, and none while it shows', async (t) => {
  const { watch } = await start(t);
  watch.noteFailure(failed(502, HTML));
  watch.noteFailure(noReply());
  watch.noteFailure(failed(504, HTML));
  await flush();
  assert.deepEqual(watch.getWatch(), { cause: 'down', since: NOW });
  assert.deepEqual(
    net.calls.map(({ target, method }) => [target, method]),
    [
      ['api', 'GET'],
      ['app', 'HEAD'],
    ],
    'one health check for three failures; then the app’s own address, which answers: MySmartTeach is down'
  );
  watch.noteFailure(noReply());
  watch.noteLinkDown();
  await flush();
  assert.equal(net.calls.length, 2, 'while it shows, only its own polls ask');
});

test('while it shows, it asks every 5 s for 2 minutes, then every 15 s', async (t) => {
  const { watch } = await start(t);
  watch.noteFailure(noReply());
  await flush();
  for (let second = 0; second < 165; second += 1) await pass(t, 1000);
  const fast = Array.from({ length: 24 }, (_, index) => 5 * (index + 1));
  assert.deepEqual(asked(), [0, ...fast, 135, 150, 165]);
  assert.equal(watch.getWatch().cause, 'down');
});

test('each poll is 5 s ±30% at random, so many tabs never ask at once: 3.5 s at the least, 6.5 s at the most', async (t) => {
  const { watch, random } = await start(t);
  random.mock.mockImplementation(() => 0);
  watch.noteFailure(noReply());
  await flush();
  await pass(t, 3499);
  assert.deepEqual(asked(), [0], 'random 0: not before 3.5 s');
  random.mock.mockImplementation(() => 0.9999999);
  await pass(t, 1);
  assert.deepEqual(asked(), [0, 3.5]);
  await pass(t, 6499);
  assert.deepEqual(asked(), [0, 3.5], 'random 0.9999999: not before 6.5 s');
  await pass(t, 1);
  assert.deepEqual(asked(), [0, 3.5, 10]);
});

test('when the API answers, it closes at once; the visible page’s data and nextTry() follow 0–10 s later', async (t) => {
  const { watch, random } = await start(t);
  watch.noteFailure(noReply());
  await flush();
  let tried = false;
  void watch.nextTry().then(() => (tried = true));
  await pass(t, 5000); // the first poll: still down, so nextTry() waits for the API
  net.api = 'up';
  await pass(t, 5000); // the second poll answers
  assert.deepEqual(watch.getWatch(), { cause: null, since: null });
  assert.deepEqual([globalThis.refetched, tried], [[], false], 'the refresh waits its random share of 10 s');
  await pass(t, 4999);
  assert.deepEqual([globalThis.refetched, tried], [[], false]);
  await pass(t, 1);
  assert.deepEqual(globalThis.refetched, [{ type: 'active', stale: true }], 'only the visible page’s stale data');
  assert.equal(tried, true);
  // Each tab's share of the 10 s is Math.random(): 0 refreshes at once, 0.99 after 9.9 s.
  for (const [share, wait] of [
    [0, 0],
    [0.99, 9900],
  ]) {
    random.mock.mockImplementation(() => share);
    net.api = 'gone';
    watch.noteFailure(noReply());
    await flush();
    net.api = 'up';
    await pass(t, 7000); // its first poll, 3.5–6.5 s on, answers
    assert.equal(watch.getWatch().cause, null);
    const before = globalThis.refetched.length;
    if (wait) await pass(t, wait - 1);
    assert.equal(globalThis.refetched.length, before, `share ${share}: not before ${wait} ms`);
    await pass(t, 1);
    assert.equal(globalThis.refetched.length, before + 1);
  }
});

test('nextTry() with nothing showing: about 5 s later', async (t) => {
  const { watch } = await start(t);
  let tried = false;
  void watch.nextTry().then(() => (tried = true));
  await pass(t, 4999);
  assert.equal(tried, false);
  await pass(t, 1);
  assert.equal(tried, true);
});

test('offline: the browser says so, or the app’s own address doesn’t answer either; the words change in place', async (t) => {
  const { watch } = await start(t);
  globalThis.navigator.onLine = false;
  watch.noteFailure(noReply());
  await flush();
  assert.deepEqual(watch.getWatch(), { cause: 'offline', since: NOW });
  assert.deepEqual(asked('app'), [], 'the browser said so: the app’s address isn’t asked');
  globalThis.navigator.onLine = true; // back online, but MySmartTeach is still down
  await pass(t, 5000);
  assert.deepEqual(watch.getWatch(), { cause: 'down', since: NOW });
  net.app = 'gone'; // the app's own address stops answering too: this device is offline
  await pass(t, 5000);
  assert.deepEqual(watch.getWatch(), { cause: 'offline', since: NOW });
});

test('the device going offline is checked after 5 s, so a short drop shows nothing; back online asks at once', async (t) => {
  const { watch } = await start(t);
  net.app = 'gone';
  globalThis.navigator.onLine = false;
  watch.noteOffline();
  await pass(t, 3000);
  globalThis.navigator.onLine = true;
  watch.noteOnline(); // a 3 s drop
  await pass(t, 10000);
  assert.deepEqual([watch.getWatch().cause, net.calls.length], [null, 0]);
  globalThis.navigator.onLine = false;
  watch.noteOffline();
  await pass(t, 4999);
  assert.equal(net.calls.length, 0);
  await pass(t, 1);
  assert.equal(watch.getWatch().cause, 'offline');
  Object.assign(net, { api: 'up', app: 'up' });
  globalThis.navigator.onLine = true;
  await act(async () => (watch.noteOnline(), await flush()));
  assert.equal(watch.getWatch().cause, null, 'online: it asks at once, and the API answers');
  // Over an open "back shortly", the offline words show at once.
  net.api = 'gone';
  watch.noteFailure(noReply());
  await flush();
  assert.equal(watch.getWatch().cause, 'down');
  globalThis.navigator.onLine = false;
  watch.noteOffline();
  assert.equal(watch.getWatch().cause, 'offline');
});

// The dialog, as it renders over a page: { open, words in order } and its props.
async function openPage(t, path, { token = 'teacher-token', owner = null } = {}) {
  const modules = await start(t);
  screen.path = path;
  if (token) storage.authToken = token;
  globalThis.ownerTokenValue = owner;
  let view;
  await act(async () => (view = create(React.createElement(modules.BackShortly))));
  mounted.push(view);
  const down = () => act(async () => (modules.watch.noteFailure(noReply()), await flush()));
  return { ...modules, view, down, dialog: () => view.root.findByType('Dialog') };
}
const textOf = (node) =>
  typeof node === 'string' ? node : (node?.children || []).map((child) => textOf(child)).join('');
function parts(view) {
  return view.root.findByType('DialogContent').children.map((child) => {
    if (child.type === 'span') return `icon ${child.children[0].type}`;
    if (child.type === 'Box') return `status ${textOf(child)}`;
    return textOf(child);
  });
}

test('the dialog on a teacher page: the icon, the title, the body, "You’re still signed in.", then "Checking again…"', async (t) => {
  const { view, down, dialog } = await openPage(t, '/classes');
  assert.equal(dialog().props.open, false);
  await down();
  assert.equal(dialog().props.open, true);
  assert.deepEqual(parts(view), ['icon CloudSyncOutlined', W.title, W.body, W.signedIn, `status ${W.checking}`]);
  const { maxWidth, fullWidth, disableEscapeKeyDown, onClose, className, transitionDuration } = dialog().props;
  assert.deepEqual(
    { maxWidth, fullWidth, disableEscapeKeyDown, onClose, className, transitionDuration },
    {
      maxWidth: 'xs',
      fullWidth: true,
      disableEscapeKeyDown: true,
      onClose: undefined,
      className: undefined,
      transitionDuration: undefined,
    },
    'no close: Escape and the backdrop do nothing; the theme’s own dialog look'
  );
  assert.deepEqual(
    [view.root.findByType('h2').props.style, view.root.findByType('DialogContent').props.sx],
    [
      { textWrap: 'balance' },
      {
        display: 'grid',
        justifyItems: 'center',
        textAlign: 'center',
        py: 4,
        '& .mst-empty-text + .mst-empty-text': { mt: '12px' },
      },
    ],
    'the title breaks evenly on a phone; 32 px above the icon and below the status; its paragraphs 12 px apart'
  );
  assert.equal(view.root.findByType('CircularProgress').props.size, 16);
  assert.equal(
    view.root.findAll((node) => node.type === 'Button').length,
    0,
    'no Retry button, no countdown, no error code'
  );
});

// One look on every page: parent mode has used the teacher's look since Phase 1.38 (the Designer's P2, 16:27).
test('the words are design.md §5’s; the look is the same on every page, which decides the signed-in line; parents have their own words', async (t) => {
  const { BACK_SHORTLY } = await start(t);
  assert.deepEqual(BACK_SHORTLY, W);
  const lines = async (path, options) => {
    const { view, down, dialog } = await openPage(t, path, options);
    await down();
    return { className: dialog().props.className, signedIn: parts(view).includes(W.signedIn) };
  };
  const { view, down } = await openPage(t, '/family/children/c-1/homework');
  await down();
  assert.deepEqual(
    parts(view),
    [
      'icon CloudSyncOutlined',
      'We’ll be back in a moment',
      'This page goes on by itself. You don’t have to do anything.',
      `status ${W.checking}`,
    ],
    'the parent side (Phase 1.71, design B12)'
  );
  for (const pupil of ['/join', '/join/ABC123', '/quiz/join/ABC123', '/quiz/sp/join/XYZ789']) {
    assert.deepEqual(
      await lines(pupil),
      { className: undefined, signedIn: false },
      `${pupil}: a pupil isn't signed in`
    );
  }
  assert.deepEqual(await lines('/owner/users'), { className: undefined, signedIn: false }, 'the owner’s own sign-in');
  assert.deepEqual(await lines('/owner/users', { owner: 'owner-token' }), { className: undefined, signedIn: true });
  assert.deepEqual(await lines('/reset-password', { token: null }), { className: undefined, signedIn: false });
  const signIn = await openPage(t, '/login', { token: null }); // both sides' own page: the parents' plain words
  await signIn.down();
  assert.ok(parts(signIn.view).includes('We’ll be back in a moment'));
});

test('after 3 minutes the long-wait line is added after the body; reduced motion shows the dialog at once', async (t) => {
  const { view, down, dialog } = await openPage(t, '/assessments');
  screen.reduced = true;
  await down();
  assert.equal(dialog().props.transitionDuration, 0);
  await pass(t, 179999);
  assert.deepEqual(parts(view), ['icon CloudSyncOutlined', W.title, W.body, W.signedIn, `status ${W.checking}`]);
  await pass(t, 1);
  assert.deepEqual(parts(view), [
    'icon CloudSyncOutlined',
    W.title,
    W.body,
    W.longWait,
    W.signedIn,
    `status ${W.checking}`,
  ]);
});

test('offline: its own icon and words, with no long-wait line; a change of cause stays in the open dialog', async (t) => {
  const { view, down, dialog } = await openPage(t, '/classes');
  globalThis.navigator.onLine = false;
  await down();
  const opened = [];
  const look = () => (opened.push(dialog().props.open), parts(view));
  assert.deepEqual(look(), ['icon WifiOffOutlined', W.offlineTitle, W.offlineBody, W.signedIn, `status ${W.checking}`]);
  await pass(t, 240000);
  assert.ok(!look().includes(W.longWait), 'no long-wait line while offline: the wait is the device’s');
  globalThis.navigator.onLine = true; // online again, MySmartTeach still down: the words change in place
  await pass(t, 15000);
  await pass(t, 1); // the long-wait line's timer: already past 3 minutes
  assert.deepEqual(look(), ['icon CloudSyncOutlined', W.title, W.body, W.longWait, W.signedIn, `status ${W.checking}`]);
  assert.deepEqual(opened, [true, true, true], 'it never closed and reopened');
});

test('offline, a parent’s page and the sign-in stay open and readable, with no dialog over them (Phase 1.71, design B12)', async (t) => {
  for (const path of ['/family/children/c-1', '/login', '/register/parent']) {
    const { down, dialog } = await openPage(t, path);
    globalThis.navigator.onLine = false;
    await down();
    assert.equal(dialog().props.open, false, path);
    globalThis.navigator.onLine = true; // our own server is down after all: the dialog says so
    await pass(t, 15000);
    assert.equal(dialog().props.open, true, path);
  }
});

test('when the API answers, the dialog closes and keeps its words while it fades', async (t) => {
  const { view, down, dialog } = await openPage(t, '/');
  globalThis.navigator.onLine = false;
  await down();
  const offline = ['icon WifiOffOutlined', W.offlineTitle, W.offlineBody, W.signedIn, `status ${W.checking}`];
  assert.deepEqual([dialog().props.open, parts(view)], [true, offline]);
  globalThis.navigator.onLine = true;
  net.api = 'up';
  await pass(t, 5000);
  assert.deepEqual([dialog().props.open, parts(view)], [false, offline]);
});

test('the browser’s offline and online events reach the watch while the app is open', async (t) => {
  const { dialog } = await openPage(t, '/');
  net.app = 'gone';
  globalThis.navigator.onLine = false;
  await act(async () => window.dispatchEvent(new Event('offline')));
  await pass(t, 5000);
  assert.equal(dialog().props.open, true);
  Object.assign(net, { api: 'up', app: 'up' });
  globalThis.navigator.onLine = true;
  await act(async () => (window.dispatchEvent(new Event('online')), await flush()));
  assert.equal(dialog().props.open, false);
});

test('the owner panel’s client asks the same watch; the logging calls never do', async (t) => {
  const { watch } = await start(t);
  const busy = failed(503, { detail: 'The server is busy. Try again in a moment.' });
  await assert.rejects(owner.failed(busy), (error) => error === busy);
  await flush();
  assert.equal(net.calls.length, 0, 'the app’s own 503: no health check');
  await assert.rejects(owner.failed(failed(502, HTML)));
  await flush();
  assert.deepEqual(watch.getWatch(), { cause: 'down', since: NOW });
  // uiLog.js and clientErrors.js send by fetch and sendBeacon: no API client, so a failed log never asks the watch.
  for (const file of ['src/services/uiLog.js', 'src/services/clientErrors.js']) {
    assert.doesNotMatch(readFileSync(file, 'utf8'), /serverWatch|noteFailure|from '(\.\/api|axios)(\.js)?'/, file);
  }
});

test('a pupil’s live room: "Reconnecting…", a health check at 8 s, and the dialog in its place, never with it', async (t) => {
  const { LiveRoom, watch } = await start(t);
  const place = { session: { id: 'run-1', quiz_title: 'Cells' }, participant: { display_name: 'Ada' } };
  globalThis.pupil = { state: { phase: 'waiting', question: null }, connected: false };
  let view;
  await act(async () => (view = create(React.createElement(LiveRoom, { place, onLeave: () => {} }))));
  mounted.push(view);
  const note = () => view.root.findByType('PlayFrame').props.note;
  assert.equal(note(), 'reconnecting');
  await pass(t, 7999);
  assert.deepEqual([note(), net.calls.length], ['reconnecting', 0], 'a short drop: the room’s own line only');
  await pass(t, 1);
  assert.deepEqual(asked(), [8], 'the link down 8 s asks the health check');
  assert.equal(watch.getWatch().cause, 'down');
  assert.equal(note(), null, 'the dialog replaces "Reconnecting…"');
  net.api = 'up';
  await pass(t, 5000);
  assert.equal(note(), 'slow', 'MySmartTeach answers, the link is still down: the room’s own words again');
  globalThis.pupil.connected = true;
  await act(async () => view.update(React.createElement(LiveRoom, { place, onLeave: () => {} })));
  assert.equal(note(), null);
  net.calls = [];
  await pass(t, 60000);
  assert.deepEqual(net.calls, [], 'a connected room asks nothing');
});
