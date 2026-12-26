// The app's two looks (Phase 1.71, D22): which one an address wears, whose light or dark it has, and that index.html's
// script, which runs before any code of ours, comes to the same for every address and every device.
// Area: platform
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { LOOKS, isShared, keepMode, keptMode, lookOf, memoryOf } from '../src/services/look.js';

const store = (kept = {}) => ({ getItem: (k) => kept[k] ?? null, setItem: (k, v) => (kept[k] = v), kept });
const closed = {
  getItem: () => {
    throw new Error('closed');
  },
  setItem: () => {
    throw new Error('closed');
  },
};
const onDevice = (storage) =>
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true, writable: true });

const PARENTS = [
  '/family',
  '/family/children/a1',
  '/parents',
  '/register/parent',
  '/register/parent/code',
  '/switch/parent',
  '/reset-password/parent',
];
const SHARED = ['/login', '/login/', '/login/parent', '/login/school', '/register', '/register/'];
const SCHOOL = [
  '/',
  '/register/school',
  '/switch/school',
  '/reset-password',
  '/families',
  '/settings/switch',
  '/loginx',
];

test('the parents’ pages wear the parent look, signed in or not, and nothing else does', () => {
  for (const path of PARENTS) assert.deepEqual([lookOf(path), isShared(path)], ['parent', false], path);
  for (const path of [...SCHOOL, '']) assert.deepEqual([lookOf(path), isShared(path)], ['school', false], path);
  for (const path of SHARED) assert.deepEqual([lookOf(path), isShared(path)], ['school', true], path);
});

test('the sign-in and the question are as light or dark as the side used last here; dark where nobody chose yet', () => {
  for (const [kept, mode] of [
    [{}, 'dark'],
    [{ 'mst.side': 'teacher' }, 'dark'],
    [{ 'mst.side': 'teacher', themeMode: 'light' }, 'light'],
    [{ 'mst.side': 'parent' }, 'light'], // the exercise book they signed out of was light
    [{ 'mst.side': 'parent', themeMode: 'dark' }, 'light'],
    [{ 'mst.side': 'parent', 'mst.parent.look': 'dark', themeMode: 'light' }, 'dark'],
  ]) {
    onDevice(store(kept));
    for (const path of ['/login', '/register']) assert.equal(keptMode(memoryOf(path)), mode, JSON.stringify(kept));
    assert.equal(memoryOf('/classes'), 'school'); // every other page keeps its own look's
    assert.equal(memoryOf('/family'), 'parent');
  }
});

test('a device whose school side is dark starts the parent side light (QA A-9)', () => {
  const device = store({ themeMode: 'dark' });
  assert.equal(keptMode('school', device), 'dark');
  assert.equal(keptMode('parent', device), 'light');
});

test('changing one side leaves the other as it was', () => {
  const device = store({ themeMode: 'light' });
  keepMode('parent', 'dark', device);
  assert.equal(keptMode('parent', device), 'dark');
  assert.equal(keptMode('school', device), 'light');
});

test('without storage both looks start as they should', () => {
  assert.equal(keptMode('school', closed), 'dark');
  assert.equal(keptMode('parent', closed), 'light');
  assert.doesNotThrow(() => keepMode('parent', 'dark', closed));
});

// The script in index.html, run as a browser runs it: what it puts on the page's root.
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const script = new Function('document', 'location', 'localStorage', /<script>([^]+?)<\/script>/.exec(html)[1]);
function painted(pathname, storage) {
  const worn = {};
  const documentElement = { setAttribute: (name, value) => (worn[name] = value), style: {} };
  script({ documentElement }, { pathname, search: '' }, storage);
  return { ...worn, ...documentElement.style };
}

test('the script before the first paint says the same, for every address on every device: no flash', () => {
  const devices = [closed];
  for (const side of [null, 'teacher', 'parent', 'nonsense'])
    for (const school of [null, 'light', 'dark'])
      for (const parent of [null, 'light', 'dark', 'pink'])
        devices.push(store({ 'mst.side': side, themeMode: school, 'mst.parent.look': parent }));
  for (const device of devices) {
    onDevice(device);
    for (const path of [...PARENTS, ...SHARED, ...SCHOOL]) {
      const mode = keptMode(memoryOf(path));
      const expected = { 'data-theme-mode': mode, colorScheme: mode, background: LOOKS[lookOf(path)].ground[mode] };
      if (lookOf(path) === 'parent') expected['data-space'] = 'family';
      if (isShared(path)) expected['data-boot'] = ''; // the logo while the code comes
      assert.deepEqual(painted(path, device), expected, `${path} ${JSON.stringify(device.kept)}`);
    }
  }
});
