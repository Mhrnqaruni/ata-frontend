// The class's and the student's page in their first moment, rendered from the real components (Phase 1.73, design part 8):
// real head, real words, one thin grey line where a word comes, and no grey block.
// Area: academics
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import React from 'react';
import ReactDOMServer from 'react-dom/server';

// Bundle the frames with MUI and the router, but share this React, so the hooks see one copy.
const dir = await mkdtemp(path.join(process.cwd(), '.page-frames-test-'));
after(() => rm(dir, { recursive: true, force: true }));
const outfile = path.join(dir, 'runtime.mjs');
await build({
  stdin: {
    contents: `export { default as ClassFrame } from './src/components/classes/ClassFrame.jsx';
export { default as StudentFrame } from './src/components/profile/StudentFrame.jsx';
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
const { ClassFrame, StudentFrame, MemoryRouter } = await import(pathToFileURL(outfile));

const html = (Frame, props) =>
  ReactDOMServer.renderToStaticMarkup(
    React.createElement(MemoryRouter, null, React.createElement(Frame, props))
  ).replace(/<style[^>]*>[\s\S]*?<\/style>/g, '');
const text = (markup) => markup.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const lineHeights = (markup) => [...markup.matchAll(/MuiSkeleton[^>]*height:(\d+)px/g)].map((hit) => Number(hit[1]));

test('a class whose row the list knew: its name and number of students stand there at once', () => {
  const markup = html(ClassFrame, { known: { name: '9B Science', studentCount: 11 } });
  assert.match(text(markup), /Classes .*9B Science .*Add students .*11 Students — Class grade — Assessments graded/);
  assert.match(text(markup), /Student Student ID Overall grade Actions/);
  assert.equal((markup.match(/<tr/g) || []).length, 7, 'the head and six rows');
});

test('a class nobody knows yet: one line in place of its name, words for ears, buttons that rest', () => {
  const markup = html(ClassFrame, {});
  assert.match(text(markup), /Loading the class/);
  assert.equal((markup.match(/<button[^>]*disabled/g) || []).length, 2);
});

test('a student: name and number when a list knew them, the panel with its words, the table with its head', () => {
  const known = text(html(StudentFrame, { known: { name: 'Ella Brown', studentId: '23105' } }));
  assert.match(known, /Ella Brown/);
  assert.match(known, /Student ID 23105/);
  for (const page of [known, text(html(StudentFrame, {}))]) {
    assert.match(page, /Overall grade .*Overall average — .*Graded — Waiting for you — Absent/);
    assert.match(page, /Type Assessment Date Mark Actions/);
  }
  assert.match(text(html(StudentFrame, {})), /Loading the student/);
});

test('no grey block: every line is thin', () => {
  for (const markup of [html(ClassFrame, {}), html(StudentFrame, {})]) {
    const heights = lineHeights(markup);
    assert.ok(heights.length > 6);
    assert.ok(
      heights.every((height) => height <= 24),
      String(heights)
    );
  }
});
