// A marked paper's page in its first moment, rendered from the real page (Phase 1.73, design part 8): the real head with
// what the pages before knew, one thin grey line where a word comes, buttons that rest, and no grey block.
// Area: assessments
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import React from 'react';
import ReactDOMServer from 'react-dom/server';

// Bundle the page with MUI and the router, but share this React, so the hooks see one copy.
const dir = await mkdtemp(path.join(process.cwd(), '.paper-frame-test-'));
after(() => rm(dir, { recursive: true, force: true }));
const outfile = path.join(dir, 'runtime.mjs');
await build({
  stdin: {
    contents: `export { default as Page } from './src/pages/assessments/AssessmentReviewPage.jsx';
export { SnackbarProvider } from './src/hooks/useSnackbar.jsx';
export { queryClient, sessionGeneration } from './src/services/queryCache.js';
export { QueryClientProvider } from '@tanstack/react-query';
export { MemoryRouter, Route, Routes } from 'react-router-dom';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  jsx: 'automatic',
  mainFields: ['module', 'main'],
  resolveExtensions: ['.js', '.jsx', '.json'], // rosterImport.js, not RosterImport.jsx
  external: ['react', 'react-dom', 'react/*', 'react-dom/*'],
  loader: { '.css': 'empty' },
  define: { 'import.meta.env.VITE_API_BASE_URL': '"http://offline.invalid"' }, // never called: nothing here runs effects
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  plugins: [
    {
      name: 'stand-ins',
      setup(build) {
        // Each icon's own file is CommonJS, which Node's rules import as an object; its ESM copy is the component.
        build.onResolve({ filter: /^@mui\/icons-material\/\w+$/ }, ({ path: icon, kind, resolveDir }) =>
          build.resolve(icon.replace('icons-material/', 'icons-material/esm/'), { kind, resolveDir })
        );
        // Who is signed in, without signing in; and the window that shows a script, with its PDF reader.
        build.onResolve({ filter: /\/(useAuth|OriginalScriptDialog)$/ }, (args) => ({
          path: args.path.split('/').pop(),
          namespace: 'stand-in',
        }));
        build.onLoad({ filter: /.*/, namespace: 'stand-in' }, () => ({
          contents: "export const useAuth = () => ({ user: { id: 'teacher' } }); export default () => null;",
        }));
      },
    },
  ],
  outfile,
  logLevel: 'error',
});
const app = await import(pathToFileURL(outfile));
// What the last test put in memory waits ten minutes to be forgotten, and Node would wait with it.
after(() => app.queryClient.clear());
const h = React.createElement;

// The page as it is before any answer: an effect asks for the paper, and this rendering runs none.
function first(memory = {}) {
  app.queryClient.clear();
  for (const [family, data] of Object.entries(memory))
    app.queryClient.setQueryData(['teacher', app.sessionGeneration(), 'teacher', ...family.split(' ')], data);
  const routes = h(
    app.Routes,
    null,
    h(app.Route, { path: '/assessments/:job_id/review/:entity_id', element: h(app.Page) })
  );
  const router = h(app.MemoryRouter, { initialEntries: ['/assessments/job/review/ann'] }, routes);
  const html = ReactDOMServer.renderToStaticMarkup(
    h(app.QueryClientProvider, { client: app.queryClient }, h(app.SnackbarProvider, null, router))
  ).replace(/<style[^>]*>[\s\S]*?<\/style>/g, '');
  const head = html.slice(html.indexOf('<header'), html.indexOf('</header>'));
  const text = (markup) =>
    markup
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  return { html, head, words: text(head), below: text(html.slice(html.indexOf('</header>'))) };
}
const row = { entityId: 'ann', studentName: 'Ann Lee', totalScore: 58, maxTotalScore: 100, status: 'AI_GRADED' };
const results = (more) => ({ 'results job': { assessmentName: 'Physics 2', students: [{ ...row, ...more }] } });

test('after the results page: name, assessment and total stand there at once, and the buttons rest', () => {
  const { head, words } = first(results());
  assert.match(words, /^Assessments \/ Results \/ Review Ann Lee Physics 2 · 58 \/ 100 points View submitted script/);
  assert.match(words, /View submitted script Prepare feedback for all students Download$/);
  const buttons = head.match(/<button[^>]*>/g);
  assert.equal(buttons.filter((button) => / disabled=""/.test(button)).length, 3);
  assert.equal(buttons.length, 4, 'and the way back, which works');
});

test('a paper that waits for a mark has no total and no Download, as when it is there', () => {
  const { words } = first(results({ totalScore: null, status: 'PENDING_REVIEW' }));
  assert.match(words, /— \/ 100 points/);
  assert.doesNotMatch(words, /Download/);
});

test('without the results page, the lists of students and assessments give the names', () => {
  const { words } = first({
    students: [{ id: 'ann', name: 'Ann Lee' }],
    assessments: [{ id: 'job', assessmentName: 'Physics 2' }],
  });
  assert.match(words, /Review Ann Lee Physics 2 · points View/);
});

test('nobody knows it: words for ears, thin grey lines, and never a wrong word', () => {
  const { html, words, below } = first();
  assert.match(words, /Review Loading the paper points View submitted script/);
  assert.match(
    below,
    /^Loading the paper All Needs a look (AI reading of the answer Mark .*Feedback for the student .*){2}$/
  );
  const heights = [...html.matchAll(/MuiSkeleton[^>]*height:(\d+)px/g)].map((hit) => Number(hit[1]));
  assert.ok(heights.length > 30);
  assert.ok(Math.max(...heights) <= 36, String(heights)); // the map's squares; design: no grey block above 64 px
});
