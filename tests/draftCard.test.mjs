// A draft's card rendered from the real component (Phase 1.64, design §3.1 and §5): the name, the neutral Draft
// chip, "class · date", "5 questions · 7 marks" (only the questions unless every question has a mark), and Continue; and
// its other states (Phase 1.73, W2, design 3.2).
// Area: assessments
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import React from 'react';
import ReactDOMServer from 'react-dom/server';

// Bundle the card with MUI and the router, but share this React, so the hooks see one copy.
const dir = await mkdtemp(path.join(process.cwd(), '.draft-card-test-'));
after(() => rm(dir, { recursive: true, force: true }));
const outfile = path.join(dir, 'runtime.mjs');
await build({
  stdin: {
    contents: `export { default as DraftCard } from './src/areas/assessments/DraftCard.jsx';
export { SnackbarProvider } from './src/hooks/useSnackbar.jsx';
export { MemoryRouter } from 'react-router-dom';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  jsx: 'automatic',
  mainFields: ['module', 'main'],
  external: ['react', 'react-dom', 'react/*', 'react-dom/*'],
  loader: { '.css': 'empty' },
  define: { 'import.meta.env.VITE_API_BASE_URL': '"http://offline.invalid"' }, // the Delete's service; never called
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
const { DraftCard, SnackbarProvider, MemoryRouter } = await import(pathToFileURL(outfile));

const html = (draft) =>
  ReactDOMServer.renderToStaticMarkup(
    React.createElement(
      MemoryRouter,
      null,
      React.createElement(SnackbarProvider, null, React.createElement(DraftCard, { draft }))
    )
  );
const text = (markup) =>
  markup
    .replace(/<style[^>]*>[\s\S]*?<\/style>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;|’/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
const day = (iso) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const draft = (extra = {}) => ({
  id: '0b6f2a52-3c1e-4d7a-9e55-2f5d8c1a0d11',
  assessmentName: 'Year 6 science test',
  className: 'Year 6 Maple',
  questions: 5,
  totalMarks: 7,
  readAt: '2026-12-02T10:00:00+00:00',
  savedAt: '2026-12-10T16:20:00+00:00',
  ...extra,
});

test('the card: name, Draft, "class · date" by the last save, "5 questions · 7 marks", and Continue', () => {
  const markup = html(draft());
  assert.equal(
    text(markup),
    `Year 6 science test Draft Year 6 Maple · ${day('2026-12-10T16:20:00+00:00')} 5 questions · 7 marks Continue`
  );
  const elements = markup.replace(/<style[^>]*>[\s\S]*?<\/style>/g, ''); // the chip's own classes, not MUI's styles
  assert.match(elements, /class="MuiChip-root[^"]*MuiChip-colorDefault/, "the chip is StatusChip's neutral default");
  assert.doesNotMatch(elements, /MuiChip-icon/, 'with no icon');
  assert.match(markup, /aria-label="Continue Year 6 science test"/);
  assert.match(markup, /aria-label="Options for Year 6 science test"/);
});

test('one question and one mark; a question without a mark shows only the questions, never a partial total', () => {
  assert.match(text(html(draft({ questions: 1, totalMarks: 1 }))), / 1 question · 1 mark Continue$/);
  const unmarked = text(html(draft({ totalMarks: null })));
  assert.match(unmarked, / 5 questions Continue$/);
  assert.doesNotMatch(unmarked, /mark/);
});

test('each state says what is happening, with a bar while something is under way (Phase 1.73, design 3.2)', () => {
  const wait = { state: 'running', step: 'reading', since: 60, expected: 330, late: false, seen: 2 };
  const none = { questions: 0, totalMarks: null, readAt: null, changedAt: '2026-12-10T16:20:00+00:00' };
  const says = (extra) => {
    const markup = html(draft({ ...none, ...extra }));
    const said = text(markup).split('2026 ').at(-1); // after the date
    return [said, /role="progressbar"/.test(markup), /aria-valuenow/.test(markup)];
  };
  assert.deepEqual(says({ state: 'named' }), ['No question paper yet Continue', false, false]);
  assert.deepEqual(says({ state: 'sending' }), ['Sending the question paper Open', true, false]);
  assert.deepEqual(says({ state: 'waiting', wait: { ...wait, state: 'waiting' } }), [
    'Waiting its turn About 5 minutes left Open',
    true,
    true,
  ]);
  assert.deepEqual(says({ state: 'reading', wait }), ['Reading the paper About 5 minutes left Open', true, true]);
  assert.deepEqual(says({ state: 'reading', wait, questions: 5, totalMarks: 7 }), [
    'Reading the paper again About 5 minutes left Open',
    true,
    true,
  ]);
  assert.deepEqual(says({ state: 'drafting', wait: { ...wait, late: true } }), [
    'Writing the model answers Taking longer than usual Open',
    true,
    false,
  ]);
  assert.deepEqual(says({ state: 'reading', wait: null }), ['Reading the paper Open', false, false]);
  const error = "The AI didn't finish its answer.";
  assert.deepEqual(says({ state: 'failed', error }), [`The paper couldn't be read. ${error} Open`, false, false]);
  const faults = 'locked.pdf has a password\nSave a copy without it, then choose that one.';
  assert.deepEqual(
    says({ state: 'failed', error: faults })[0],
    "The paper couldn't be read. locked.pdf has a password Open"
  );
});

test('never saved, the date is when it was read; with no class (tags only, a removed class) the date alone', () => {
  const read = text(html(draft({ savedAt: null, className: null })));
  assert.equal(read, `Year 6 science test Draft ${day('2026-12-02T10:00:00+00:00')} 5 questions · 7 marks Continue`);
  assert.match(text(html(draft({ className: 'Year 6 Maple +1' }))), /Draft Year 6 Maple \+1 · /);
});
