// The wizard's draft lines rendered from the real components (Phase 1.64, T-C2, design §3.2 and §3.6): the subtitle
// says Draft saved, then Changes not saved after a failed save; a closed draft's line and the other space's replace it.
// Area: assessments
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import React from 'react';
import ReactDOMServer from 'react-dom/server';

// Bundle the lines with MUI and the router, but share this React, so the hooks see one copy. The shell's space is a
// stand-in that each test sets.
const dir = await mkdtemp(path.join(process.cwd(), '.draft-notice-test-'));
after(() => rm(dir, { recursive: true, force: true }));
const outfile = path.join(dir, 'runtime.mjs');
await build({
  stdin: {
    contents: `export { default as DraftNotice, draftSubtitle } from './src/areas/assessments/DraftNotice.jsx';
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
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
  plugins: [
    {
      name: 'space-stand-in',
      setup(build) {
        build.onResolve({ filter: /\/SpaceProvider$/ }, () => ({ path: 'space', namespace: 'stand-in' }));
        build.onLoad({ filter: /.*/, namespace: 'stand-in' }, () => ({
          contents: 'export const useSpace = () => globalThis.__space ?? null;',
          loader: 'js',
        }));
      },
    },
  ],
  outfile,
  logLevel: 'error',
});
const { DraftNotice, draftSubtitle, SnackbarProvider, MemoryRouter } = await import(pathToFileURL(outfile));

const elements = (markup) => markup.replace(/<style[^>]*>[\s\S]*?<\/style>/g, ''); // not MUI's own styles
const text = (markup) =>
  elements(markup)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
const html = (element) =>
  ReactDOMServer.renderToStaticMarkup(
    React.createElement(MemoryRouter, null, React.createElement(SnackbarProvider, null, element))
  );
const wizard = React.createElement('p', null, 'The steps');

test('the subtitle: Draft saved with the name, Changes not saved in the error colour, and the state alone', () => {
  const saved = html(draftSubtitle({ open: true, failed: false }, 'Year 6 science test'));
  assert.equal(text(saved), 'Year 6 science test · Draft saved');
  assert.doesNotMatch(elements(saved), /--mst-error/);
  const failed = html(draftSubtitle({ open: true, failed: true }, 'Year 6 science test'));
  assert.equal(text(failed), 'Year 6 science test · Changes not saved');
  assert.match(elements(failed), /color:var\(--mst-error\)/);
  assert.equal(text(html(draftSubtitle({ open: true, failed: false }, '  '))), 'Draft saved');
  const waiting = html(draftSubtitle({ open: true, failed: false, waiting: true }, 'Year 6 science test'));
  assert.equal(text(waiting), 'Year 6 science test · Saving…', 'never Draft saved while a change waits (Phase 1.73)');
  assert.equal(draftSubtitle({ open: false }, 'Year 6 science test'), 'Year 6 science test', 'opening: only its name');
  assert.equal(draftSubtitle({ open: false }, ''), '', 'no draft: no subtitle');
});

test('an open draft shows the wizard itself', () => {
  assert.equal(text(html(React.createElement(DraftNotice, { closed: '', otherSpace: false }, wizard))), 'The steps');
});

test("a closed draft's line, with Go to Assessments, in place of the steps", () => {
  const markup = html(React.createElement(DraftNotice, { closed: 'This draft was deleted.' }, wizard));
  assert.equal(text(markup), 'This draft was deleted. Go to Assessments');
  assert.match(elements(markup), /MuiAlert-(colorError|standardError)/);
  assert.match(elements(markup), /class="[^"]*mst-wizard/);
});

test("the other space's words, with the switch, in place of the steps (D35)", () => {
  globalThis.__space = { space: { id: 'org-1' }, organization: { id: 'org-1', name: 'Oakfield Primary' } };
  const fromOrganization = html(React.createElement(DraftNotice, { otherSpace: true }, wizard));
  assert.equal(text(fromOrganization), 'This draft is in Personal. Switch to Personal');
  assert.match(elements(fromOrganization), /MuiAlert-(colorInfo|standardInfo)/, 'information, not an error');
  globalThis.__space = { space: { id: null }, organization: { id: 'org-1', name: 'Oakfield Primary' } };
  const fromPersonal = text(html(React.createElement(DraftNotice, { otherSpace: true }, wizard)));
  assert.equal(fromPersonal, 'This draft is in Oakfield Primary. Switch to Oakfield Primary');
  delete globalThis.__space;
});
