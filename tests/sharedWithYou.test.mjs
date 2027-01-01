// A member's organisation page (Phase 1.52 S4.2; design §3.5 and §5; SOT-5, SOT-8): what colleagues shared as the newest six
// rows, the words that say who sees what, the menu entry's names, and the read of the shared files.
// Area: organizations
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

// The page's own modules as written, with stand-ins for the API client and the query cache.
const standIns = {
  api: `export default { get: (url, config) => globalThis.__api('get', url, config) };
export const apiError = (error, fallback) => new Error(fallback);`,
  queryCache: `export const sessionGeneration = () => 5; export const cacheFamilies = { quiz: ['quizzes'] };
export const invalidateAfter = (service) => service; export const invalidateTeacher = async () => {};`,
};
const bundle = await build({
  stdin: {
    contents: `export * from './src/areas/organizations/sharedWithYou.js';
export { downloadName } from './src/areas/shared_library/fileRules.js';
export { shownType } from './src/areas/shared_library/fileOpen.js';
export { getFiles, readFile as readSharedFile } from './src/services/sharedLibraryService.js';
export { JOIN, PRIVACY, SHARED } from './src/areas/organizations/orgWords.js';
export { SPACES, orgPageName } from './src/areas/organizations/words.js';
export { readShared } from './src/areas/quizzes/library/sharing.js';
export { neverShownIn } from './src/areas/quizzes/words.js';`,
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
      setup(b) {
        b.onResolve({ filter: /(^|\/)(api|queryCache)$/ }, (args) => ({
          path: args.path.split('/').pop(),
          namespace: 'stand-in',
        }));
        b.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({ contents: standIns[args.path] }));
      },
    },
  ],
});
const m = await import(`data:text/javascript,${encodeURIComponent(bundle.outputFiles[0].text)}`);
const NOW = new Date('2026-11-23T12:00:00');

const quizzes = m.readShared({
  items: [
    { id: 'q1', title: 'Times tables sprint', shared_by_name: 'Jo Patel', shared_at: '2026-11-23T09:00:00' },
    {
      id: 'q2',
      title: 'Plant cells',
      shared_by_name: 'Ana Diaz',
      shared_by_left: true,
      shared_at: '2026-11-20T09:00:00',
    },
  ],
});
const files = [
  m.readSharedFile({
    id: 'f1',
    name: 'Fractions book',
    kind: 'pdf',
    owner_name: 'Jo Patel',
    created_at: '2026-11-22T15:00:00',
  }),
  m.readSharedFile({
    id: 'f2',
    name: 'Cell slides',
    kind: 'powerpoint',
    owner_name: 'Rosa Kim',
    created_at: '2026-11-22T09:00:00',
  }),
  m.readSharedFile({
    id: 'f3',
    name: 'Lab notes',
    kind: 'word',
    owner_name: 'Mike Okafor',
    created_at: '2026-11-10T09:00:00',
  }),
];

test('the page shows the newest items quizzes and files mixed, each with its kind, who shared it and when', () => {
  const items = m.sharedItems(quizzes, files, { now: NOW });
  assert.deepEqual(
    items.map((item) => [item.key, item.line]),
    [
      ['quiz:q1', 'Quiz · Jo Patel · Today'],
      ['file:f1', 'PDF · Jo Patel · Yesterday'],
      ['file:f2', 'PowerPoint · Rosa Kim · Yesterday'],
      ['quiz:q2', 'Quiz · Ana Diaz (left) · 20 Nov'],
      ['file:f3', 'Word · Mike Okafor · 10 Nov'],
    ]
  );
  assert.deepEqual(
    items.map((item) => item.title),
    ['Times tables sprint', 'Fractions book', 'Cell slides', 'Plant cells', 'Lab notes']
  );
});

test('a quiz opens Shared with me and a file opens itself', () => {
  const [quiz, file] = m.sharedItems(quizzes, files, { now: NOW });
  assert.equal(quiz.to, '/quizzes?tab=shared');
  assert.equal(quiz.file, undefined);
  assert.equal(file.to, undefined);
  assert.equal(file.file.id, 'f1', 'the row hands its file to the opener');
  assert.equal(m.FILES_PATH, '/library?tab=shared');
  assert.equal(m.QUIZZES_PATH, '/quizzes?tab=shared');
});

test('only the six newest show, and no lists at all is an empty page, not an error', () => {
  const many = Array.from({ length: 9 }, (_, index) =>
    m.readSharedFile({
      id: `f${index}`,
      name: `File ${index}`,
      kind: 'pdf',
      created_at: `2026-11-${10 + index}T09:00:00`,
    })
  );
  const items = m.sharedItems(quizzes, many, { now: NOW });
  assert.equal(items.length, 6);
  assert.equal(m.SHOWN, 6);
  assert.deepEqual(m.sharedItems(undefined, undefined), []);
  assert.deepEqual(m.sharedItems([], []), []);
  assert.equal(
    m.sharedItems(quizzes, undefined, { now: NOW }).length,
    2,
    'files that failed to load leave the quizzes'
  );
  assert.equal(m.sharedItems(undefined, files, { now: NOW }).length, 3, 'and the other way round');
});

test('an item with no date goes last, and a file of a kind we do not know has no kind word', () => {
  const odd = [
    m.readSharedFile({ id: 'x', name: 'Mystery', kind: 'spreadsheet', owner_name: 'Jo Patel' }),
    m.readSharedFile({
      id: 'y',
      name: 'Dated',
      kind: 'picture',
      owner_name: 'Jo Patel',
      created_at: '2026-11-01T09:00:00',
    }),
  ];
  const items = m.sharedItems([], odd, { now: NOW });
  assert.deepEqual(
    items.map((item) => item.key),
    ['file:y', 'file:x']
  );
  assert.equal(items[0].line, 'Picture · Jo Patel · 1 Nov');
  assert.equal(items[1].line, 'Jo Patel', 'no kind word and no date, only who shared it');
});

test("the server's file list is read as the page holds it", () => {
  const file = m.readSharedFile({
    id: 'f1',
    name: 'Fractions book',
    kind: 'pdf',
    content_type: 'application/pdf',
    size_bytes: 1000,
    page_count: 40,
    created_at: '2026-11-22T15:00:00Z',
    owner_user_id: 'u-jo',
    owner_name: 'Jo Patel',
    owner_left: true,
    mine: false,
    shared_with: { kind: 'everyone', people: [] },
  });
  // the page reads these six of the library's file (which carries more: its size, page count and who has it)
  assert.deepEqual(
    {
      id: file.id,
      name: file.name,
      kind: file.kind,
      ownerName: file.ownerName,
      ownerLeft: file.ownerLeft,
      createdAt: file.createdAt,
    },
    {
      id: 'f1',
      name: 'Fractions book',
      kind: 'pdf',
      ownerName: 'Jo Patel',
      ownerLeft: true,
      createdAt: '2026-11-22T15:00:00Z',
    }
  );
  assert.equal(m.readSharedFile({ id: 'f2', name: 'x', kind: 'exe' }).kind, 'other');
  assert.equal(m.readSharedFile({ id: 'f3' }).name, '');
});

test('the shared files come from the library route with view=shared, as a list or as items', async () => {
  const seen = [];
  globalThis.__api = async (method, url, config) => {
    seen.push([method, url, config.params]);
    return {
      data: { items: [{ id: 'f1', name: 'A', kind: 'pdf', owner_name: 'Jo', created_at: '2026-11-22T09:00:00Z' }] },
    };
  };
  const list = await m.getFiles('shared');
  assert.deepEqual(seen, [['get', '/api/shared-library/files', { view: 'shared' }]]);
  assert.deepEqual(
    list.map((file) => file.id),
    ['f1']
  );
  globalThis.__api = async () => ({ data: [{ id: 'f2', name: 'B', kind: 'word' }] });
  assert.deepEqual(
    (await m.getFiles('shared')).map((file) => file.kind),
    ['word']
  );
});

test('a PDF or picture is shown only when the reply is that kind of file; the rest is saved', () => {
  assert.equal(m.shownType('pdf', 'application/pdf'), 'application/pdf');
  assert.equal(m.shownType('pdf', 'application/pdf; charset=binary'), 'application/pdf');
  assert.equal(m.shownType('pdf', 'text/html'), null, 'a page is never shown from this site');
  assert.equal(m.shownType('picture', 'image/png'), 'image/png');
  assert.equal(m.shownType('picture', 'image/svg+xml'), null, 'a drawing can carry a script');
  assert.equal(m.shownType('word', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'), null);
  assert.equal(m.shownType('pdf', undefined), null);
  assert.equal(m.downloadName({ name: 'Cell slides', kind: 'powerpoint' }), 'Cell slides.pptx');
  assert.equal(m.downloadName({ name: 'Lab notes', kind: 'word' }), 'Lab notes.docx');
  assert.equal(m.downloadName({ name: 'Book', kind: 'pdf' }), 'Book.pdf');
});

test("the page's words are design.md's: shared with you, your privacy, the join page and the menu entry", () => {
  assert.equal(m.SHARED.title, 'Shared with you');
  assert.equal(m.SHARED.seeQuizzes, 'See all shared quizzes');
  assert.equal(m.SHARED.seeFiles, 'See all shared files');
  assert.equal(m.SHARED.none, 'Nothing shared with you yet');
  assert.equal(m.SHARED.noneLine, 'Quizzes and files your colleagues share appear here.');
  assert.equal(m.PRIVACY.title, 'Your privacy');
  const line = ({ subject, rest }) => `${subject}${rest}`;
  assert.equal(
    line(m.PRIVACY.admins),
    'Admins see your name, email, classes, students, results, what you share, and how much you use AI. They never see your Personal space.'
  );
  assert.equal(
    line(m.PRIVACY.teachers),
    'Other teachers see your name, what you share with them, and the name and number of a student who may be theirs, too.'
  );
  assert.equal(m.PRIVACY.nobody, undefined, 'the admins line says Personal is never seen, so no third row');
  assert.deepEqual(
    m.JOIN.disclosure.map(({ subject, rest }) => `${subject}${rest}`),
    [
      'Admins see your name, email, classes, students, results, what you share, and how much you use AI. They never see your Personal space.',
      'Teachers see your name, what you share with them, and the name and number of a student who may be theirs, too.',
      'Admins can remove you.',
    ],
    'the join page says the same three things in three lines'
  );
  assert.equal(m.orgPageName(false), 'Organisation page', 'a member');
  assert.equal(m.orgPageName(true), 'Manage organisation', 'an admin');
  assert.equal(m.SPACES.settings, undefined, 'the old name is gone');
});

test('no word the quiz pages never show is on the member page', () => {
  const text = [
    ...Object.values(m.SHARED).map((value) => (typeof value === 'function' ? value('Jo') : JSON.stringify(value))),
    m.PRIVACY.title,
    m.PRIVACY.admins.rest,
    m.PRIVACY.teachers.rest,
    ...m.JOIN.disclosure.map(({ rest }) => rest),
  ].join(' ');
  assert.deepEqual(m.neverShownIn(text), []);
});
