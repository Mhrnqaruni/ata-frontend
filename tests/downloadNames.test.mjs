// The download readers save the server's whole file name (Phase 1.54 #308, Phase 1.63 R3): a roster, a quiz run's CSV, a quiz
// report, a chat report and an assessment's analytics keep letters such as "ł" and use their own name when none comes.
// Area: platform
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { buildFileName, scriptFileName } from '../src/components/assessments/scriptFileName.js';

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
export { default as chatService } from './src/services/chatService.js';
export { downloadAssessmentAnalytics } from './src/services/assessmentAnalyticsService.js';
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
  "a chat's report": [() => r.chatService.downloadChatReport('s1', 'Year 11 - Report.docx'), 'Year 11 - Report.docx'],
  "an assessment's analytics": [() => r.downloadAssessmentAnalytics('j1', 'pdf'), 'Assessment analytics.pdf'],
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

test("a chat report keeps a Persian student's letters, and has its own name when the caller gives none", async () => {
  const name = 'سارا احمدی - Year 11, physics - Progress report - 2026-12-09.docx';
  const header = `attachment; filename="download.docx"; filename*=UTF-8''${encodeURIComponent(name)}`;
  const read = () => r.chatService.downloadChatReport('s1');
  assert.equal(await savedAs({ 'content-disposition': header }, read), name);
  assert.equal(await savedAs({}, read), 'Chat report.docx');
});

// 9 Dec 2026 at midday: the UK day is the 9th.
const NOON = new Date('2026-12-09T12:00:00Z');

test('a script is named who, then what, then the UK day, with its own type as the extension', () => {
  const name = (mime) => scriptFileName(mime, 'Sara Ahmed', 'Year 6 science test', NOON);
  assert.equal(name('application/pdf'), 'Sara Ahmed - Year 6 science test - Script - 2026-12-09.pdf');
  assert.equal(name('image/png'), 'Sara Ahmed - Year 6 science test - Script - 2026-12-09.png');
  assert.equal(name('image/jpeg'), 'Sara Ahmed - Year 6 science test - Script - 2026-12-09.jpg');
  // A picture of another type keeps the .png the link has always given a picture.
  assert.equal(name('image/webp'), 'Sara Ahmed - Year 6 science test - Script - 2026-12-09.png');
  assert.equal(name(undefined), 'Sara Ahmed - Year 6 science test - Script - 2026-12-09.png');
});

test('the day is the UK day, not the device', () => {
  // 23:30 UTC on 30 June is half past midnight on 1 July in London (summer time); in winter London keeps UTC.
  assert.equal(buildFileName(['Script'], 'pdf', new Date('2026-06-30T23:30:00Z')), 'Script - 2026-07-01.pdf');
  assert.equal(buildFileName(['Script'], 'pdf', new Date('2026-12-09T23:30:00Z')), 'Script - 2026-12-09.pdf');
  assert.match(buildFileName(['Script'], 'pdf'), /^Script - \d{4}-\d\d-\d\d\.pdf$/);
});

test('a part loses what Windows refuses, and keeps its commas', () => {
  assert.equal(
    buildFileName(['a/b:c*?', 'Year 11, physics'], 'pdf', NOON),
    'a b c - Year 11, physics - 2026-12-09.pdf'
  );
  assert.equal(buildFileName(['"Sara" <Ahmed> | \\ ?'], 'pdf', NOON), 'Sara Ahmed - 2026-12-09.pdf');
  // Spaces and dots are trimmed at both ends, and runs of spaces become one.
  assert.equal(buildFileName(['  ..Sara   Ahmed. . '], 'pdf', NOON), 'Sara Ahmed - 2026-12-09.pdf');
  // Control and bidi characters go, and whitespace such as a tab becomes a space.
  assert.equal(buildFileName(['Sa‮ra\u0007\tAhmed⁦'], 'pdf', NOON), 'Sara Ahmed - 2026-12-09.pdf');
});

test('a Windows device name gets " file", whichever its case', () => {
  assert.equal(
    buildFileName(['CON', 'com1', 'Lpt9', 'COM10'], 'pdf', NOON),
    'CON file - com1 file - Lpt9 file - COM10 - 2026-12-09.pdf'
  );
});

test('the letters of every script stay, and an empty part is left out', () => {
  assert.equal(
    scriptFileName('application/pdf', 'سارا احمدی', 'Year 6 science test', NOON),
    'سارا احمدی - Year 6 science test - Script - 2026-12-09.pdf'
  );
  assert.equal(buildFileName(['', null, undefined, '  ', '/', 'Script'], 'pdf', NOON), 'Script - 2026-12-09.pdf');
  assert.equal(scriptFileName('application/pdf', undefined, undefined, NOON), 'Script - 2026-12-09.pdf');
});

test('a part is cut to 60 characters, counting a picture character as one', () => {
  assert.equal(buildFileName(['x'.repeat(100)], 'pdf', NOON), `${'x'.repeat(60)} - 2026-12-09.pdf`);
  // The cut never leaves a space at its end.
  assert.equal(buildFileName([`${'x'.repeat(59)} y`], 'pdf', NOON), `${'x'.repeat(59)} - 2026-12-09.pdf`);
  assert.equal(buildFileName(['😀'.repeat(70)], 'pdf', NOON), `${'😀'.repeat(60)} - 2026-12-09.pdf`);
});
