// The download readers save the server's whole file name (Phase 1.54, #308): a class roster, a live run's CSV and a
// pupil's quiz report keep letters such as "ł" (read from filename*), and use their own name when the server gives none.
// Area: platform
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

// The shared client and the cache that wraps each service are stood in for: a reader sees only a reply with headers.
const STAND_INS = {
  api: `export const apiError = (error, fallback) => new Error(fallback);
export default { get: async () => globalThis.reply };`,
  queryCache: `export const invalidateAfter = (service) => service;
export const cacheFamilies = new Proxy({}, { get: () => 'family' });`,
};

const bundle = await build({
  stdin: {
    contents: `export { default as classService } from './src/services/classService.js';
export { default as quizService } from './src/services/quizService.js';
export { downloadReport } from './src/areas/quizzes/review/api.js';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'esm',
  platform: 'node',
  write: false,
  logLevel: 'error',
  plugins: [
    {
      name: 'stand-ins',
      setup(build) {
        build.onResolve({ filter: /(^|\/)(api|queryCache)$/ }, (args) => ({
          path: args.path.split('/').pop(),
          namespace: 'stand-in',
        }));
        build.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({
          contents: STAND_INS[args.path],
          loader: 'js',
        }));
      },
    },
  ],
});
const r = await import(`data:text/javascript,${encodeURIComponent(bundle.outputFiles[0].text)}`);

// What the server sends for "Łukasz.csv": the plain name has lost its first letter's form, filename* has the whole name.
const POLISH = `attachment; filename="Lukasz.csv"; filename*=UTF-8''%C5%81ukasz.csv`;

// Runs a reader against a reply with these headers, and gives the name its download link was told to save as.
async function savedAs(headers, read) {
  const link = {
    click() {},
    remove() {},
    parentNode: { removeChild() {} },
    setAttribute(name, value) {
      this[name] = value;
    },
  };
  globalThis.document = { createElement: () => link, body: { appendChild() {} } };
  globalThis.window = { URL };
  globalThis.reply = { data: new Blob(['x']), headers };
  await read();
  return link.download;
}

const readers = {
  'a class roster': [() => r.classService.exportClassRoster('c1'), 'roster_c1.csv'],
  "a live run's CSV": [() => r.quizService.exportSessionCSV('s1'), 'quiz_session_s1_analytics.csv'],
  "a pupil's report": [
    () => r.downloadReport('live', 'run1', { id: 'p1', name: 'Zoë Hart' }, 'docx'),
    'Zoë_Hart_Quiz_Report.docx',
  ],
};

for (const [name, [read, fallback]] of Object.entries(readers)) {
  test(`${name} saves the whole name from filename*, and its own name when the server gives none`, async () => {
    assert.equal(await savedAs({ 'content-disposition': POLISH }, read), 'Łukasz.csv');
    assert.equal(
      await savedAs({ 'content-disposition': 'attachment; filename="Zoe_Hart.docx"' }, read),
      'Zoe_Hart.docx'
    );
    assert.equal(await savedAs({}, read), fallback);
  });
}
