// Define's sources rendered from the real component (Phase 1.64, design §3.3 and §3.4): after a reading, one row names
// the files that were read; while the files differ, the uploaders, Read again and its line show. While something runs,
// one line and bar stands in their place, and after a first reading that failed, why, with Try again (Phase 1.73, W2).
// The rules behind them are wizardFiles.test.mjs's.
// Area: assessments
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import React from 'react';
import ReactDOMServer from 'react-dom/server';

const dir = await mkdtemp(path.join(process.cwd(), '.define-sources-test-'));
after(() => rm(dir, { recursive: true, force: true }));
const outfile = path.join(dir, 'runtime.mjs');
await build({
  stdin: {
    contents: `export { default as DefineSources } from './src/areas/assessments/DefineSources.jsx';
export { initialStateV2, wizardReducerV2, filesChanged, papersNotSent, sameFiles } from './src/pages/assessments/NewAssessmentV2.state.js';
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
    {
      // The page counts read files with pdf.js in the browser; here no file has a count.
      name: 'page-counts-stand-in',
      setup(build) {
        build.onResolve({ filter: /\/usePageCounts$/ }, () => ({ path: 'usePageCounts', namespace: 'stand-in' }));
        build.onLoad({ filter: /.*/, namespace: 'stand-in' }, () => ({ contents: 'export default () => () => null;' }));
      },
    },
  ],
  outfile,
  logLevel: 'error',
});
const { DefineSources, MemoryRouter, initialStateV2, wizardReducerV2, filesChanged, papersNotSent, sameFiles } =
  await import(pathToFileURL(outfile));

const text = (html) =>
  html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;|’/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ');
const paper = { name: 'year6-science-paper.png', size: 40960 };
const page2 = { name: 'year6-science-paper-page2.png', size: 38912 };
const key = { name: 'year6-science-answer-key.png', size: 38000 };
const reading = { sections: [{ id: 's1', title: 'A', questions: [{ id: 'q1', text: 'Name a gas.', maxScore: 1 }] }] };
const run = (state, ...actions) => actions.reduce(wizardReducerV2, state);
const opened = (questionFiles, answerKeyFiles) =>
  run(
    initialStateV2,
    { type: 'START_PARSING' },
    { type: 'RESTORE_ANALYSIS', payload: { questionFiles, answerKeyFiles } },
    { type: 'PARSE_SUCCESS', payload: reading }
  );
const why = React.createElement('p', { id: 'wizard-next-why' }, 'WHY-LINE');
const page = (state, now = {}) => {
  const define = React.createElement(DefineSources, {
    state,
    dispatch() {},
    reading: { result: reading, line: null, failed: '', read() {}, ...now },
    filesDiffer: filesChanged(state),
    unread: Boolean(now.failed) && sameFiles(state),
    why,
  });
  return text(ReactDOMServer.renderToStaticMarkup(React.createElement(MemoryRouter, null, define)));
};

test('after a reading, one row: Add or change files and the names of the files that were read', () => {
  const shown = page(opened([paper], [key]));
  assert.match(
    shown,
    /^ ?Add or change files Read from year6-science-paper\.png and year6-science-answer-key\.png\. ?$/
  );
  assert.doesNotMatch(shown, /Add (more )?question paper files|Read again|Structure assessment|WHY-LINE/);
  assert.match(
    page(opened([paper, page2], [])),
    /Read from year6-science-paper\.png and year6-science-paper-page2\.png\. No answer key\./
  );
  assert.match(
    page(opened([paper, page2], [key])),
    /Read from year6-science-paper\.png, year6-science-paper-page2\.png and /
  );
});

test('chosen and not sent yet: only what the server has not got, and nothing while a paper is on its way', () => {
  const choose = (question, answers = []) => [
    { type: 'SET_QUESTION_FILES', payload: question },
    { type: 'SET_ANSWER_KEY_FILES', payload: answers },
  ];
  const chosen = run(initialStateV2, ...choose([paper, page2], [key]));
  assert.equal(papersNotSent(initialStateV2), 0);
  assert.equal(papersNotSent(chosen), 3);
  assert.equal(papersNotSent(chosen, true), 0);
  assert.equal(papersNotSent(run(chosen, { type: 'READ_FAILED' })), 0, 'its draft keeps them');
  assert.equal(papersNotSent(opened([paper], [key])), 0);
  assert.equal(papersNotSent(run(opened([paper], [key]), ...choose([paper, page2], [key]))), 1);
  assert.equal(papersNotSent(run(opened([paper], [key]), ...choose([paper]))), 0, 'one less is nothing to lose');
});

test('a draft whose files are no longer stored shows only Add or change files', () => {
  assert.match(page(opened([], [])), /^ ?Add or change files ?$/);
});

test('while the files differ: the uploaders, Read again, and the line beside it, with no why-line there', () => {
  const shown = page(run(opened([paper], [key]), { type: 'SET_QUESTION_FILES', payload: [paper, page2] }));
  assert.match(shown, /Question paper Add more question paper files .* Reading order 1\. year6-science-paper\.png/);
  assert.match(shown, /Answer key \(optional\) Add more answer key files/);
  assert.match(shown, /Read again The questions below were read before you changed the files\./);
  assert.doesNotMatch(shown, /Add or change files|WHY-LINE/);
});

const files = (question, key = []) => ({ question, key });
const line = {
  what: 'Reading the paper',
  wait: { state: 'running' },
  files: files(['Random Forest.pdf']),
  listed: true,
};
test('while it reads: one line in place of the boxes and the button, from which files, and that the teacher may go', () => {
  assert.equal(
    page(initialStateV2, { line }).trim(),
    'Reading the paper From Random Forest.pdf. No answer key, so AI writes the model answers, too. ' +
      "You can leave this page. You'll find this draft under Assessments ."
  );
  const many = files(['p1.jpg', 'p2.jpg', 'p3.jpg', 'p4.jpg'], ['key.pdf']);
  const sending = page(initialStateV2, {
    line: { ...line, what: 'Sending the question paper', files: many, listed: false },
  });
  assert.equal(sending.trim(), 'Sending the question paper From p1.jpg, p2.jpg, p3.jpg and 2 more.');
  assert.equal(page(initialStateV2, { line: { ...line, what: '' } }).trim(), '', 'a draft that is just opening: grey');
});

test('a paper that could not be read: why, Try again with the same files, or Structure assessment for others', () => {
  const failed = "The AI didn't finish its answer.";
  const state = run(
    initialStateV2,
    { type: 'RESTORE_ANALYSIS', payload: { questionFiles: [paper], answerKeyFiles: [] } },
    { type: 'READ_FAILED' }
  );
  const same = page(state, { failed });
  assert.match(
    same,
    /The paper couldn't be read\. The AI didn't finish its answer\. Your files are still here\. Try again Question paper/
  );
  assert.match(same, /1\. year6-science-paper\.png/);
  assert.doesNotMatch(same, /Structure assessment|WHY-LINE/, 'one button at a time');
  const other = page(run(state, { type: 'SET_QUESTION_FILES', payload: [paper, page2] }), { failed });
  assert.match(other, /The paper couldn't be read\..* Structure assessment WHY-LINE/);
  assert.doesNotMatch(other, /Try again/);
  const locked = 'locked.pdf has a password\nSave a copy without it, then choose that one.';
  const faults = page(state, {
    failed: `${locked}\n\nKey.docx can’t be opened\nSave it as a PDF, then choose that one.`,
  });
  assert.match(
    faults,
    /^ ?locked\.pdf has a password Save a copy without it, then choose that one\. Key\.docx can't be opened Save it as a PDF/
  );
  assert.doesNotMatch(faults, /Try again|Structure assessment|couldn't be read/, 'the same file fails again');
  const swapped = page(run(state, { type: 'SET_QUESTION_FILES', payload: [page2] }), { failed: locked });
  assert.match(swapped, /locked\.pdf has a password .* Structure assessment/);
  const none = page(run(state, { type: 'SET_QUESTION_FILES', payload: [] }), { failed });
  assert.doesNotMatch(none, /Try again|Your files are still here/);
});

test('before a reading, as today: both uploaders, Structure assessment and the why-line beside it', () => {
  const shown = page(run(initialStateV2, { type: 'SET_QUESTION_FILES', payload: [paper] }));
  assert.match(shown, /Add more question paper files .* Add answer key files .* Structure assessment WHY-LINE/);
  assert.doesNotMatch(shown, /Add or change files|Read again/);
});
