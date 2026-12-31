// The question before work is lost by leaving a page (Phase 1.73, step 6.1; design.md 12.3): the browser's Back is held
// before the router hears of it, the other ways out ask once, and the words for chosen files.
// Area: platform
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { askFirst, confirmLeave, setGuard, watchBack } from '../src/services/leaving.js';

// A tab as the browser and the router see it: listeners run in the order they were added, as Chrome runs the window's.
function tab(entries) {
  const listeners = [];
  const heard = []; // the addresses the router was told of
  let at = entries.length - 1;
  const win = {
    addEventListener: (_, listener) => listeners.push(listener),
    location: {
      get pathname() {
        return entries[at];
      },
    },
    history: {
      get state() {
        return { idx: at };
      },
      go: (by) => move(by),
    },
  };
  const move = (by) => {
    at += by;
    let stopped = false;
    for (const listener of listeners) if (!stopped) listener({ stopImmediatePropagation: () => (stopped = true) });
  };
  watchBack(win);
  win.addEventListener('popstate', () => heard.push(win.location.pathname));
  return { back: () => move(-1), forward: () => move(1), heard, where: () => win.location.pathname };
}

test('Back is asked about once; staying puts the address back and the page never goes', () => {
  const asked = [];
  let answer = false;
  const page = tab(['/assessments', '/assessments/quick']);
  setGuard({ path: '/assessments/quick', entry: 1, ask: () => (asked.push('?'), answer) });
  page.back();
  assert.deepEqual([page.where(), asked.length], ['/assessments/quick', 1]);
  assert.ok(!page.heard.includes('/assessments'), 'the router never heard of the other page');
  answer = true;
  page.back();
  assert.deepEqual([page.where(), page.heard.at(-1), asked.length], ['/assessments', '/assessments', 2]);
  setGuard(null);
});

test('nothing to lose, or a step inside the same page: nobody is asked', () => {
  const page = tab(['/assessments', '/assessments/quick', '/assessments/quick']);
  setGuard({ path: '/assessments/quick', entry: 2, ask: () => assert.fail('asked') });
  page.back(); // from ?id=… to the same page without it
  assert.deepEqual(page.heard, ['/assessments/quick']);
  setGuard(null);
  page.back();
  assert.equal(page.where(), '/assessments');
  assert.equal(confirmLeave(), true);
});

test('the account menu, the notices and the space switcher get the page’s own question', () => {
  setGuard({ path: '/x', entry: 0, ask: () => false });
  assert.equal(confirmLeave(), false);
  setGuard({ path: '/x', entry: 0, ask: () => true });
  assert.equal(confirmLeave(), true);
  setGuard(null);
});

test('the browser asks before the tab closes, but not once the sign-in is over', () => {
  const kept = { authToken: 'x' };
  globalThis.localStorage = { getItem: (name) => kept[name] ?? null };
  const held = () => {
    const event = { preventDefault: () => (event.held = true) };
    askFirst(event);
    return Boolean(event.held);
  };
  assert.equal(held(), true);
  delete kept.authToken;
  assert.equal(held(), false);
  delete globalThis.localStorage;
});

test('the words for files that aren’t sent, for one and for more', async () => {
  const { outputFiles } = await build({
    stdin: {
      contents: `export { leaveFiles } from './src/areas/assessments/useFilesNotSent.js';`,
      resolveDir: process.cwd(),
    },
    bundle: true,
    format: 'esm',
    platform: 'node',
    write: false,
    logLevel: 'error',
  });
  const { leaveFiles } = await import(`data:text/javascript,${encodeURIComponent(outputFiles[0].text)}`);
  assert.equal(
    leaveFiles(1),
    "Leave without your file? The file you chose isn't sent yet, so you'd have to choose it again."
  );
  assert.equal(
    leaveFiles(3),
    "Leave without your files? The 3 files you chose aren't sent yet, so you'd have to choose them again."
  );
});
