// Define's sources rendered from the real component (Phase 1.64, design §3.3 and §3.4): after a reading, one row names
// the files that were read; while the files differ, the uploaders, Read again and its line show; before a reading, as
// today. The rules behind them are wizardFiles.test.mjs's.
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
export { initialStateV2, wizardReducerV2, filesChanged } from './src/pages/assessments/NewAssessmentV2.state.js';`,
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
const { DefineSources, initialStateV2, wizardReducerV2, filesChanged } = await import(pathToFileURL(outfile));

const text = (html) =>
  html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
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
const page = (state) =>
  text(
    ReactDOMServer.renderToStaticMarkup(
      React.createElement(DefineSources, {
        state,
        dispatch() {},
        analysis: { status: 'completed', result: reading },
        filesDiffer: filesChanged(state),
        onRead() {},
        why,
      })
    )
  );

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

test('while Read again runs, the button says so and the one working line sits beside it', () => {
  const changed = run(opened([paper], [key]), { type: 'SET_QUESTION_FILES', payload: [paper, page2] });
  const shown = page(run(changed, { type: 'START_PARSING' }));
  assert.match(shown, /Reading documents… WHY-LINE/);
  assert.doesNotMatch(shown, /were read before you changed/);
});

test('before a reading, as today: both uploaders, Structure assessment and the why-line beside it', () => {
  const shown = page(run(initialStateV2, { type: 'SET_QUESTION_FILES', payload: [paper] }));
  assert.match(shown, /Add more question paper files .* Add answer key files .* Structure assessment WHY-LINE/);
  assert.doesNotMatch(shown, /Add or change files|Read again/);
});
