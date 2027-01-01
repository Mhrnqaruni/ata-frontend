// The one line for every wait (Phase 1.73, design part 2): the words for the time, a bar that never goes back and never
// stands at 99%, and what the real component writes while something runs, when it's ready and when it stopped.
// Area: assessments
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { isRunning, LATE, leftWords, waitNow } from '../src/areas/assessments/progress/waitRules.js';

const running = (more) => ({
  state: 'running',
  step: 'reading',
  since: 60,
  expected: 300,
  late: false,
  seen: 2,
  ...more,
});

test('the time that is left: never seconds, rounded up, in fives above 20 minutes, in hours above two', () => {
  const words = [
    [0, 'Less than a minute left'],
    [59, 'Less than a minute left'],
    [60, 'Less than a minute left'],
    [65, 'Less than a minute left'],
    [66, 'About 2 minutes left'],
    [300, 'About 5 minutes left'],
    [301, 'About 6 minutes left'],
    [20 * 60, 'About 20 minutes left'],
    [21 * 60, 'About 25 minutes left'],
    [74 * 60, 'About 75 minutes left'],
    [120 * 60, 'About 120 minutes left'],
    [121 * 60, 'About 2 hours left'],
    [170 * 60, 'About 3 hours left'],
  ];
  for (const [seconds, left] of words) assert.equal(leftWords(seconds), left, `${seconds} s`);
});

test('it moves on by itself between two answers, waiting for its turn or running', () => {
  assert.deepEqual(waitNow(running()), { runs: true, share: 0.2, part: 0.2, left: 'About 4 minutes left' });
  assert.equal(waitNow(running(), 90).part, 0.5);
  assert.equal(waitNow(running({ state: 'waiting' }), 90).part, 0.5, 'one bar from the press to the end');
});

test('it never goes back: with more time expected it stands still, and only the words change', () => {
  const later = waitNow(running({ since: 200, expected: 800 }), 0, 0.6);
  assert.equal(later.part, 0.6);
  assert.equal(later.left, 'About 10 minutes left');
});

test('over the expected time it only moves, so it never stands at 99%', () => {
  const over = waitNow(running({ since: 299 }), 1);
  assert.equal(over.part, null);
  assert.equal(over.left, LATE);
  // The server expects more now: the words say so, and a bar that was full doesn't come back.
  const more = waitNow(running({ since: 301, expected: 600 }), 0, over.share);
  assert.equal(more.part, null);
  assert.equal(more.left, 'About 5 minutes left');
});

test("the server says that a step takes longer than usual: no time is promised, and the next step's bar goes on", () => {
  const late = waitNow(running({ late: true }), 0, 0.1);
  assert.deepEqual([late.part, late.left], [null, LATE]);
  assert.equal(waitNow(running({ since: 90 }), 0, late.share).part, 0.3);
  assert.equal(waitNow(running({ expected: null, late: true })).left, LATE);
});

test('where the work is counted, the bar shows that, also when it is late, and it never goes back', () => {
  const marking = (more) => waitNow(running({ step: 'marking', done: 3, total: 12, ...more }));
  assert.deepEqual(marking(), { runs: true, share: 0.25, part: 0.25, left: 'About 4 minutes left' });
  assert.deepEqual([marking({ late: true }).part, marking({ late: true }).left], [0.25, LATE]);
  assert.deepEqual([marking({ expected: null }).part, marking({ expected: null }).left], [0.25, '']);
  assert.equal(marking({ done: 0 }).part, 0);
  assert.equal(
    waitNow(running({ done: 3, total: 12 }), 0, 0.4).part,
    0.4,
    'the time before the first answer was ahead'
  );
  assert.equal(marking({ done: 12 }).part, null, 'all answers are back: it only moves until the end');
  assert.equal(waitNow(running({ done: null, total: null })).part, 0.2, 'a wait that nobody can count');
});

test('the time since the last sign of life changes nothing here: the server alone judges a silence', () => {
  assert.deepEqual(waitNow(running({ seen: 100 })), waitNow(running()));
});

test('nobody knows how long: the bar moves, and nothing is said about the time', () => {
  for (const expected of [null, undefined, 0]) {
    assert.deepEqual(waitNow(running({ expected })), { runs: true, share: 0, part: null, left: '' });
  }
  assert.equal(waitNow({ state: 'running' }).left, '', 'an old server that sends only the state');
});

test('only a waiting or a running thing has a bar', () => {
  assert.deepEqual(
    ['waiting', 'running', 'done', 'stopped'].filter((state) => isRunning({ state })),
    ['waiting', 'running']
  );
  assert.equal(isRunning(null), false);
  assert.equal(waitNow(null).runs, false);
});

// The component as it is, with MUI's icons, but sharing this React, so the hooks see one copy.
const dir = await mkdtemp(path.join(process.cwd(), '.wait-line-test-'));
after(() => rm(dir, { recursive: true, force: true }));
const outfile = path.join(dir, 'runtime.mjs');
await build({
  stdin: {
    contents: "export { default as WaitLine } from './src/areas/assessments/progress/WaitLine.jsx';",
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  jsx: 'automatic',
  mainFields: ['module', 'main'],
  external: ['react', 'react-dom', 'react/*', 'react-dom/*'],
  loader: { '.css': 'empty' },
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  plugins: [
    {
      // Each icon's own file is CommonJS, which Node's rules import as an object; its ESM copy is the component.
      name: 'esm-icons',
      setup(build) {
        build.onResolve({ filter: /^@mui\/icons-material\/\w+$/ }, ({ path: icon, kind, resolveDir }) =>
          build.resolve(icon.replace('icons-material/', 'icons-material/esm/'), { kind, resolveDir })
        );
      },
    },
  ],
  outfile,
  logLevel: 'error',
});
const { WaitLine } = await import(pathToFileURL(outfile));
const html = (props) =>
  ReactDOMServer.renderToStaticMarkup(React.createElement(WaitLine, props)).replace(
    /<style[^>]*>[\s\S]*?<\/style>/g,
    ''
  );

test('while it runs: the words, the time, the filled bar with both for ears, and the note', () => {
  const page = html({ wait: running(), what: 'Writing the feedback', note: 'You can leave this page.', box: true });
  assert.match(page, /class="mst-wait" data-box="true"/);
  assert.match(page, /role="status">Writing the feedback<\/span>/, 'a new step is read out; the time is not in it');
  assert.match(page, /class="mst-wait-left">About 4 minutes left</);
  assert.match(page, /aria-valuetext="Writing the feedback\. About 4 minutes left"/);
  assert.match(page, /aria-valuenow="20"/);
  assert.match(page, /data-part="" role="progressbar" style="--part:0\.2"/);
  assert.match(page, /class="mst-wait-note">You can leave this page\.</);
});

test('without a time: the moving bar, the words alone, and no number', () => {
  const page = html({ wait: { state: 'running' }, what: 'Sending the question paper', note: ['One.', null, 'Two.'] });
  assert.match(page, /aria-valuetext="Sending the question paper"/);
  assert.doesNotMatch(page, /data-part|aria-valuenow|mst-wait-left|data-box/);
  assert.equal(page.match(/mst-wait-note/g).length, 2, 'several small lines, without the empty one');
});

test('narrow on a card; and when this page cannot reach the server, the words say so in place of the time', () => {
  const page = html({ wait: running(), what: 'Reading the paper', narrow: true, lost: true });
  assert.match(page, /class="mst-wait" data-narrow="true"/);
  assert.match(page, /class="mst-wait-left">Reconnecting…</);
  assert.match(page, /--part:0\.2/, 'the bar stands where it was');
  const ready = html({ wait: { state: 'done' }, what: 'Ready.', lost: true });
  assert.doesNotMatch(ready, /Reconnecting/);
});

test('ready and stopped: a sign and the words, no bar; stopped has its one button', () => {
  const ready = html({ wait: { state: 'done' }, what: 'The feedback is ready.' });
  assert.match(ready, /<svg[\s\S]*<\/svg>The feedback is ready\./);
  assert.doesNotMatch(ready, /progressbar|mst-wait-left/);
  const button = React.createElement('button', { type: 'button' }, 'Try again');
  const stopped = html({ wait: { state: 'stopped' }, what: "The feedback couldn't be written.", action: button });
  assert.match(stopped, /<svg[\s\S]*Try again<\/button>/);
  assert.doesNotMatch(stopped, /progressbar/);
});
