// An assessment's results in the page's first moment and from its memory (Phase 1.73, W5), rendered from the real page: its
// real frame at once, no grey for who was there before, and an old mark or name never comes back.
// Area: assessments
import test, { after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import React from 'react';
import ReactDOMServer from 'react-dom/server';

// Bundle the page with MUI, the router and the real memory, but share this React, so the hooks see one copy.
const dir = await mkdtemp(path.join(process.cwd(), '.results-page-test-'));
after(() => rm(dir, { recursive: true, force: true }));
const outfile = path.join(dir, 'runtime.mjs');
await build({
  stdin: {
    contents: `export { default as ResultsPage } from './src/pages/assessments/AssessmentResultsPage.jsx';
export * from './src/services/queryCache.js';
export { SnackbarProvider } from './src/hooks/useSnackbar.jsx';
export { QueryClientProvider } from '@tanstack/react-query';
export { MemoryRouter, Routes, Route } from 'react-router-dom';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  jsx: 'automatic',
  mainFields: ['module', 'main'],
  external: ['react', 'react-dom', 'react/*', 'react-dom/*'],
  loader: { '.css': 'empty' },
  define: { 'import.meta.env.VITE_API_BASE_URL': '"http://offline.invalid"' }, // nothing is asked while it's rendered
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  plugins: [
    {
      name: 'stand-ins',
      setup(build) {
        // Each icon's own file is CommonJS, which Node's rules import as an object; its ESM copy is the component.
        build.onResolve({ filter: /^@mui\/icons-material\/\w+$/ }, ({ path: icon, kind, resolveDir }) =>
          build.resolve(icon.replace('icons-material/', 'icons-material/esm/'), { kind, resolveDir })
        );
        // esbuild doesn't tell costLine.js from CostLine.jsx, nor rosterImport.js from RosterImport.jsx.
        build.onResolve({ filter: /\/(costLine|rosterImport)$/ }, ({ path: file, resolveDir }) => ({
          path: path.join(resolveDir, `${file}.js`),
        }));
        // Who is signed in, and the answer key's window, which brings a reader for PDFs that needs a browser.
        build.onResolve({ filter: /\/(useAuth(\.jsx)?|QuickAnswerKey)$/ }, () => ({
          path: 'both',
          namespace: 'stand-in',
        }));
        build.onLoad({ filter: /.*/, namespace: 'stand-in' }, () => ({
          contents: `export const useAuth = () => ({ user: { id: 'A' } });
export const AnswerKeyNote = () => null;
export default AnswerKeyNote;`,
        }));
      },
    },
  ],
  outfile,
  logLevel: 'error',
});
const page = await import(pathToFileURL(outfile));
const { queryClient, cacheFamilies, invalidateTeacher, resetTeacherSession, sessionGeneration } = page;

const key = (...family) => ['teacher', sessionGeneration(), 'A', ...family];
const h = React.createElement;
const html = () => {
  const route = h(page.Route, { path: '/assessments/:job_id/results', element: h(page.ResultsPage) });
  const router = h(page.MemoryRouter, { initialEntries: ['/assessments/job_1/results'] }, h(page.Routes, null, route));
  const app = h(page.QueryClientProvider, { client: queryClient }, h(page.SnackbarProvider, null, router));
  return ReactDOMServer.renderToStaticMarkup(app).replace(/<style[^>]*>[\s\S]*?<\/style>/g, '');
};
const text = (markup) => markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const greyLines = (markup) => [...markup.matchAll(/MuiSkeleton[^>]*height:(\d+)px/g)].map((hit) => Number(hit[1]));
const button = (markup, label) => markup.match(new RegExp(`<button[^>]*>(?:(?!</button>).)*${label}`))[0];

const student = (id, studentName, totalScore) => ({
  entityId: id,
  studentId: `n-${id}`,
  studentName,
  status: 'TEACHER_GRADED',
  totalScore,
  maxTotalScore: 100,
});
const RESULTS = {
  jobId: 'job_1',
  assessmentName: 'Forces and motion',
  status: 'Completed',
  assessmentOnly: false,
  students: [student('s1', 'Amara Bello', 80), student('s2', 'Ben Carter', 60)],
  heldFiles: [],
  heldQuestions: [],
  answerKey: null,
};

beforeEach(() => resetTeacherSession());
after(() => queryClient.clear());

test('the first time: the real head, tabs, figures and table head at once, and thin lines only for the rows', () => {
  const markup = html();
  assert.match(text(markup), /Loading the results .*Students Analytics .*Students shown — Average of graded/);
  assert.match(text(markup), /Average of graded submissions — Needs review — .*Student Status Grade Actions/);
  assert.match(button(markup, 'Download marked papers'), /disabled/);
  assert.equal((markup.match(/<tr/g) || []).length, 7, 'the head and six rows');
  const heights = greyLines(markup);
  assert.ok(heights.length > 6 && Math.max(...heights) <= 24, String(heights));
});

test('what the list of assessments knew, its name and how it stands, is there from the first moment', () => {
  queryClient.setQueryData(key('assessments'), [
    { id: 'job_1', assessmentName: 'Forces and motion', status: 'Completed' },
  ]);
  const words = text(html());
  assert.match(words, /Assessments \/ Forces and motion Forces and motion Completed/);
  assert.doesNotMatch(words, /Loading the results/);
});

test('open before: the whole page is there at once, without one grey line', () => {
  queryClient.setQueryData(key('results', 'job_1'), RESULTS);
  const markup = html();
  assert.match(text(markup), /Students shown 2 Average of graded submissions 70\.0% Needs review 0/);
  assert.match(text(markup), /Amara Bello .*80\.0 \/ 100\.0 .*Ben Carter .*60\.0 \/ 100\.0/);
  assert.deepEqual(greyLines(markup), []);
  assert.doesNotMatch(button(markup, 'Download marked papers'), /disabled/);
});

test('a saved mark, a changed student and brought work drop it from memory', async () => {
  for (const family of ['assessment', 'roster', 'all']) {
    queryClient.setQueryData(key('results', 'job_1'), RESULTS);
    await invalidateTeacher(cacheFamilies[family], false);
    assert.equal(queryClient.getQueryData(key('results', 'job_1')), undefined, family);
  }
});

test('another space drops it, too', () => {
  queryClient.setQueryData(key('results', 'job_1'), RESULTS);
  resetTeacherSession();
  assert.equal(queryClient.getQueryCache().getAll().length, 0);
  assert.match(text(html()), /Loading the results/);
});

// A tab drops another tab's whole message if one name in it is unknown (queryCache.js), so old marks would stay there.
test('every family that a change names is known to the other tabs', () => {
  for (const [name, families] of Object.entries(cacheFamilies)) {
    assert.deepEqual(
      families.filter((family) => !cacheFamilies.all.includes(family)),
      [],
      name
    );
  }
});
