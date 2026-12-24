// Page code loading ahead while idle (Phase 1.60, #452): in the list's order and one page at a time; nothing on data
// saver or a slow connection, nothing while the open page loads or the tab is offline; a failed load or the stop ends
// it; and a preloaded page renders at once.
// Area: platform
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import React, { Suspense } from 'react';
import Renderer, { act } from 'react-test-renderer';
import { lazyPage } from '../src/services/pageViews.js';
import { preloadNext, preloadWhenIdle } from '../src/services/preloadPages.js';

// A clock the test moves, and idle time on demand.
mock.timers.enable({ apis: ['setTimeout'] });
const idleTurns = new Map();
let lastId = 0;
globalThis.requestIdleCallback = (turn) => (idleTurns.set(++lastId, turn), lastId);
globalThis.cancelIdleCallback = (id) => idleTurns.delete(id);
const flush = () => new Promise((resolve) => setImmediate(resolve));
// Moves the clock on by `ms`, runs the turns then waiting for idle time and lets their loads go on. Returns how many
// turns ran.
async function wait(ms) {
  await flush();
  mock.timers.tick(ms);
  const turns = [...idleTurns.values()];
  idleTurns.clear();
  turns.forEach((turn) => turn());
  await flush();
  return turns.length;
}
const connect = (connection, onLine = true) =>
  Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { connection, onLine } });
connect({ effectiveType: '4g', saveData: false });
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// A page whose code loads at once, noting its name.
const page = (name, started) => ({ preload: async () => started.push(name) });

test('loads the pages in order from 1 s after the start, one at a time, each after the last has finished', async () => {
  const started = [];
  const finish = {};
  const slow = (name) => ({
    preload: () =>
      new Promise((resolve) => {
        started.push(name);
        finish[name] = resolve;
      }),
  });
  const stop = preloadWhenIdle([slow('a'), slow('b'), slow('c')], () => true);
  assert.equal(await wait(999), 0);
  assert.equal(await wait(1), 1);
  assert.deepEqual(started, ['a']);
  assert.equal(await wait(5000), 0); // a is still loading, so no turn waits
  finish.a();
  await wait(1000);
  assert.deepEqual(started, ['a', 'b']);
  finish.b();
  await wait(1000);
  assert.deepEqual(started, ['a', 'b', 'c']);
  finish.c();
  assert.equal(await wait(1000), 1); // the turn after the last finds the list done...
  assert.equal(await wait(5000), 0); // ...and stops
  stop();
});

test('loads nothing with data saver on, or on a slow-2g, 2g or 3g connection', async () => {
  for (const connection of [
    { saveData: true },
    { effectiveType: 'slow-2g' },
    { effectiveType: '2g' },
    { effectiveType: '3g' },
  ]) {
    connect(connection);
    const started = [];
    preloadWhenIdle([page('a', started)], () => true);
    assert.equal(await wait(1000), 1);
    assert.equal(await wait(5000), 0, JSON.stringify(connection)); // stopped for good
    assert.deepEqual(started, []);
  }
  connect({ effectiveType: '4g', saveData: false });
});

test('what the next press needs loads together once the open page stands, on a slow line and with data saver, too', async () => {
  for (const connection of [{ effectiveType: '4g' }, { saveData: true }, { effectiveType: '3g' }]) {
    connect(connection);
    const started = [];
    let stands = false;
    const failing = { preload: () => (started.push('a'), Promise.reject(new Error('network blip'))) };
    preloadNext([failing, page('b', started), page('c', started)], () => stands);
    await wait(1000);
    assert.deepEqual(started, []);
    stands = true;
    await wait(200);
    assert.deepEqual(started, ['a', 'b', 'c']);
    await wait(1000);
    assert.equal(started.length, 3); // once
    const stop = preloadNext([page('d', started)], () => true);
    stop();
    await wait(1000);
    assert.equal(started.length, 3);
  }
  connect({ effectiveType: '4g', saveData: false });
});

test('loads nothing while the open page is still loading, checking each second, then goes on', async () => {
  let settled = false;
  const started = [];
  const stop = preloadWhenIdle([page('a', started)], () => settled);
  assert.equal(await wait(1000), 1);
  assert.equal(await wait(1000), 1);
  assert.deepEqual(started, []);
  settled = true;
  await wait(1000);
  assert.deepEqual(started, ['a']);
  stop();
});

test('a load that fails stops the rest', async () => {
  const started = [];
  const failing = {
    preload: async () => {
      started.push('a');
      throw new Error('network blip');
    },
  };
  preloadWhenIdle([failing, page('b', started)], () => true);
  await wait(1000);
  assert.equal(await wait(5000), 0);
  assert.deepEqual(started, ['a']);
});

test('loads nothing while offline, checking each second, then goes on', async () => {
  connect({ effectiveType: '4g' }, false);
  const started = [];
  const stop = preloadWhenIdle([page('a', started)], () => true);
  assert.equal(await wait(1000), 1);
  assert.equal(await wait(1000), 1);
  assert.deepEqual(started, []);
  connect({ effectiveType: '4g' });
  await wait(1000);
  assert.deepEqual(started, ['a']);
  stop();
});

test('the stop function clears the waiting timer or idle callback, and nothing more loads', async () => {
  const started = [];
  preloadWhenIdle([page('a', started)], () => true)(); // stopped while its timer waits
  assert.equal(await wait(5000), 0);
  const stop = preloadWhenIdle([page('b', started)], () => true);
  mock.timers.tick(1000); // its turn now waits for idle time
  assert.equal(idleTurns.size, 1);
  stop();
  assert.equal(idleTurns.size, 0);
  assert.equal(await wait(5000), 0);
  assert.deepEqual(started, []);
});

test('a preloaded page renders at once, with no "Loading page…"; a page not preloaded still shows it first', async () => {
  const shown = [];
  const Fallback = () => {
    shown.push('Loading page…');
    return 'Loading page…';
  };
  const module = { default: () => React.createElement('p', null, 'the page') };
  const render = async (Page) => {
    shown.length = 0;
    let view;
    await act(async () => {
      view = Renderer.create(
        React.createElement(Suspense, { fallback: React.createElement(Fallback) }, React.createElement(Page))
      );
    });
    return view.toJSON();
  };
  const preloaded = lazyPage(async () => module);
  await preloaded.preload();
  assert.deepEqual(await render(preloaded), { type: 'p', props: {}, children: ['the page'] });
  assert.deepEqual(shown, []);
  assert.deepEqual(await render(lazyPage(async () => module)), { type: 'p', props: {}, children: ['the page'] });
  assert.deepEqual(shown, ['Loading page…']);
});
