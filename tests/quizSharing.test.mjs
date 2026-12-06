// Sharing quizzes with an organisation in the quiz list (Phase 1.51 S5.2; Phase 1.52 S4.1; design §3.7 and §5; SOT-2,
// SOT-7): which tab is open, which ⋯ menu items a row has, the Shared chip, how the shared list is read and searched, the
// words and refusals, and the calls.
// Area: quizzes
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

// The sharing modules as written, with stand-ins for the API client and the query cache (not the library's own api.js).
const standIns = {
  api: `export default {
    get: (url, config) => globalThis.__api('get', url, undefined, config),
    post: (url, body, config) => globalThis.__api('post', url, body, config),
  };
  export const apiError = (error, fallback) => {
    const detail = error?.response?.data?.detail;
    return Object.assign(new Error(typeof detail === 'string' && detail ? detail : fallback), { reference: error?.reference });
  };`,
  queryCache: `export const sessionGeneration = () => 7; export const cacheFamilies = { quiz: ['quizzes'] };
export const invalidateAfter = (service) => service;`,
};
const bundle = await build({
  stdin: {
    contents: `export * from './src/areas/quizzes/library/sharing.js';
export * from './src/areas/quizzes/library/sharingApi.js';
export { SHARING } from './src/areas/quizzes/library/sharingWords.js';
export { SHARE } from './src/areas/organizations/share/shareWords.js';
export { LIBRARY } from './src/areas/quizzes/library/words.js';
export { menuItems } from './src/areas/quizzes/library/rows.js';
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
      setup(build) {
        build.onResolve({ filter: /services\/(api|queryCache)$/ }, (args) => ({
          path: args.path.split('/').pop(),
          namespace: 'stand-in',
        }));
        build.onLoad({ filter: /.*/, namespace: 'stand-in' }, (args) => ({ contents: standIns[args.path] }));
      },
    },
  ],
});
const s = await import(`data:text/javascript,${encodeURIComponent(bundle.outputFiles[0].text)}`);

const NOW = new Date('2026-11-23T12:00:00');
const quiz = (extra = {}) => ({ id: 'q1', title: 'Fractions check', state: 'ready', run_count: 0, ...extra });
const oak = { id: 'org-1', name: 'Oak Primary School' };
const inOak = { organization: oak, inOrganization: true };
const inPersonal = { organization: oak, inOrganization: false };

test('where the teacher works: the organisation, whether this tab is in it, and whether they administer it', () => {
  assert.deepEqual(s.sharingContext(null), { organization: null, inOrganization: false, isAdmin: false });
  const shell = (space, role) => ({
    space,
    organization: { id: 'org-1', name: 'Oak', role },
    isAdmin: role === 'admin',
  });
  assert.deepEqual(s.sharingContext(shell({ id: 'org-1', name: 'Oak' }, 'admin')), {
    organization: { id: 'org-1', name: 'Oak' },
    inOrganization: true,
    isAdmin: true,
  });
  assert.equal(s.sharingContext(shell({ id: 'org-1', name: 'Oak' }, 'member')).isAdmin, false);
  const personal = s.sharingContext(shell({ id: null, name: null }, 'admin'));
  assert.equal(personal.inOrganization, false, 'in Personal the tabs, the chip and Share are gone');
  assert.equal(personal.isAdmin, false, "an organisation's admin is no admin of Personal");
  assert.deepEqual(
    personal.organization,
    { id: 'org-1', name: 'Oak' },
    'but Personal still offers Copy to the organisation'
  );
});

test('the tab comes from the address, and only an organisation has the second one (design §3.7)', () => {
  const at = (query) => new URLSearchParams(query);
  assert.equal(s.libraryTab(at('tab=shared'), true), 'shared');
  assert.equal(s.libraryTab(at(''), true), 'mine');
  assert.equal(s.libraryTab(at('tab=other'), true), 'mine');
  assert.equal(s.libraryTab(at('tab=shared'), false), 'mine', "Personal's Quizzes page doesn't change");
  assert.equal(s.libraryTab(at('state=draft&tab=shared'), true), 'shared');
});

test('a row menu offers Share… or Copy to the organisation, and never a control that can only refuse', () => {
  assert.deepEqual(s.sharingItems(quiz(), inOak), ['share']);
  assert.deepEqual(
    s.sharingItems(quiz({ shared_at: '2026-11-22T09:00:00Z' }), inOak),
    ['share'],
    'Share… also changes who has it and stops sharing, so a shared quiz has the same one item'
  );
  assert.deepEqual(
    s.sharingItems(quiz({ archived_at: '2026-11-01T09:00:00Z' }), inOak),
    [],
    "an archived quiz can't be shared"
  );
  for (const empty of [inOak, inPersonal])
    assert.deepEqual(
      s.sharingItems(quiz({ question_count: 0 }), empty),
      [],
      'a quiz with no questions is refused both ways, so it has neither'
    );
  assert.deepEqual(s.sharingItems(quiz({ question_count: 3 }), inOak), ['share']);
  assert.deepEqual(s.sharingItems(quiz(), inPersonal), ['copyToOrg']);
  assert.deepEqual(s.sharingItems(quiz({ archived_at: '2026-11-01T09:00:00Z' }), inPersonal), [], 'or copied into it');
  assert.deepEqual(s.sharingItems(quiz(), { organization: null, inOrganization: false }), []);
  assert.deepEqual(s.sharingItems(quiz(), undefined), []);
});

test("the sharing items sit after Make a copy, before Add tag, and today's menu is unchanged without them", () => {
  assert.deepEqual(s.menuItems(quiz()), ['start', 'edit', 'rename', 'copy', 'tags', 'archive']);
  assert.deepEqual(s.menuItems(quiz(), s.sharingItems(quiz(), inOak)), [
    'start',
    'edit',
    'rename',
    'copy',
    'share',
    'tags',
    'archive',
  ]);
  assert.deepEqual(s.menuItems(quiz(), s.sharingItems(quiz(), inPersonal)).slice(3, 6), ['copy', 'copyToOrg', 'tags']);
});

test("the menu's words are design §5's: Share…, and Copy to the organisation from Personal", () => {
  assert.equal(s.sharingLabel('share', oak.name), 'Share…');
  assert.equal(s.sharingLabel('copyToOrg', oak.name), 'Copy to Oak Primary School');
  assert.equal(s.SHARING.mine, 'My quizzes');
  assert.equal(s.SHARING.shared, 'Shared with me');
  assert.equal(s.LIBRARY.makeCopy, 'Make a copy');
  assert.equal(s.SHARING.copyAdded, 'Copy added to My quizzes');
  assert.equal(s.SHARING.copiedTo(oak.name), 'Copied to Oak Primary School');
  assert.equal(s.SHARING.none, 'No shared quizzes yet');
  assert.equal(s.SHARING.noneLine, 'Quizzes your colleagues share appear here.');
  assert.equal(s.SHARING.alsoStops, 'It also stops being shared.');
});

test('the Shared chip is quiet and its tooltip names who has the quiz (design §3.2)', () => {
  const chip = (fields) => s.sharedChip(quiz(fields), oak);
  assert.equal(chip({}), null, 'a quiz nobody has shows no chip');
  assert.deepEqual(chip({ shared_at: '2026-11-22T09:00:00Z', shared_with: { kind: 'everyone', people: [] } }), {
    label: 'Shared',
    tip: 'Shared with all teachers in Oak Primary School',
  });
  const people = [
    { user_id: 'u-jo', name: 'Jo Patel' },
    { user_id: 'u-ana', name: 'Ana Diaz' },
    { user_id: 'u-rosa', name: 'Rosa Kim' },
  ];
  assert.equal(chip({ shared_with: { kind: 'people', people: people.slice(0, 1) } }).tip, 'Shared with Jo Patel');
  assert.equal(chip({ shared_with: { kind: 'people', people } }).tip, 'Shared with Jo Patel and 2 others');
  assert.equal(
    chip({ shared_at: '2026-11-22T09:00:00Z' }).tip,
    '',
    'a row with only the date still shows the chip; its tooltip waits for who has it'
  );
  assert.equal(chip({ shared_with: { kind: 'people', people: [] } }).tip, 'No teacher has it now');
  assert.equal(s.isShared(quiz({ shared_with: null, shared_at: null })), false);
});

test('no word the quiz pages never show is in the sharing words', () => {
  const text = Object.values({ ...s.SHARING, ...s.SHARE })
    .map((value) => (typeof value === 'function' ? value('Oak', 'Oak') : String(value)))
    .join(' ');
  assert.deepEqual(s.neverShownIn(text), []);
});

test("a copy of a colleague's quiz starts with no classes, never the original's (plan check 9b)", () => {
  const original = quiz({ classes: [{ id: 'c1', name: '8B' }] });
  assert.deepEqual(s.copyStartClasses(original, true), [], "the original's classes are another teacher's");
  assert.deepEqual(s.copyStartClasses(original, false), original.classes, 'a quiz of your own keeps its classes');
  assert.deepEqual(s.copyStartClasses({ id: 'q2' }, false), []);
  assert.deepEqual(s.copyStartClasses({ id: 'q2' }, true), []);
});

test("the colleagues' list is read as the app holds it, with (left) for a sharer who left", () => {
  const rows = s.readShared({
    items: [
      {
        id: 'a',
        title: 'Times tables sprint',
        question_count: 20,
        shared_by_name: 'Jo Patel',
        shared_by_id: 'u-jo',
        shared_by_left: false,
        shared_with: { kind: 'people', people: [{ user_id: 'u-ana', name: 'Ana Diaz' }] },
        shared_at: '2026-11-22T09:00:00Z',
        updated_at: '2026-11-22T10:00:00Z',
      },
      {
        id: 'b',
        title: 'Plant cells quick check',
        question_count: 10,
        shared_by_name: 'Ana Diaz',
        shared_by_left: true,
        shared_at: '2026-11-20T09:00:00Z',
        updated_at: '2026-11-20T10:00:00Z',
      },
    ],
  });
  assert.deepEqual(
    rows.map((row) => [row.id, row.title, row.questionCount, s.sharedByText(row), row.sharedAt, row.updatedAt]),
    [
      ['a', 'Times tables sprint', 20, 'Jo Patel', '2026-11-22T09:00:00Z', '2026-11-22T10:00:00Z'],
      ['b', 'Plant cells quick check', 10, 'Ana Diaz (left)', '2026-11-20T09:00:00Z', '2026-11-20T10:00:00Z'],
    ]
  );
  assert.deepEqual(rows[0].sharedWith, { kind: 'people', people: [{ id: 'u-ana', name: 'Ana Diaz' }] });
  assert.equal(rows[0].sharedById, 'u-jo');
  assert.equal(rows[1].sharedWith, null, 'a row that says nothing about who has it');
  assert.equal(rows[1].sharedById, null, 'and the owner is unknown, so the dialog matches them by name');
  assert.equal(
    s.readShared({ items: [{ id: 'z', title: 'No count' }] })[0].questionCount,
    null,
    'a missing count is not 0'
  );
  assert.deepEqual(s.readShared(undefined), []);
  assert.deepEqual(s.readShared({}), []);
  assert.deepEqual(s.readShared({ items: [] }), []);
});

test("searching the colleagues' quizzes matches words of the title or the sharer, in any case", () => {
  const rows = s.readShared({
    items: [
      { id: 'a', title: 'Times tables sprint', shared_by_name: 'Jo Patel' },
      { id: 'b', title: 'Plant cells quick check', shared_by_name: 'Ana Diaz' },
      { id: 'c', title: 'Fractions', shared_by_name: 'Jo Patel' },
    ],
  });
  const ids = (text) => s.filterShared(rows, text).map((row) => row.id);
  assert.deepEqual(ids(''), ['a', 'b', 'c'], 'no search keeps them all');
  assert.deepEqual(ids('   '), ['a', 'b', 'c']);
  assert.deepEqual(ids('TIMES'), ['a']);
  assert.deepEqual(ids('jo'), ['a', 'c'], "the sharer's name counts");
  assert.deepEqual(ids('plant check'), ['b'], 'every word must match');
  assert.deepEqual(ids('plant fractions'), []);
  assert.deepEqual(ids(undefined), ['a', 'b', 'c']);
});

test("the line under a shared quiz's title follows the table's layout", () => {
  const row = s.readShared({
    items: [{ id: 'a', title: 'T', question_count: 20, shared_by_name: 'Jo Patel', updated_at: '2026-11-22T10:00:00' }],
  })[0];
  assert.equal(s.sharedMeta(row, 'wide', NOW), '20 questions', 'the Edited column has the day');
  assert.equal(s.sharedMeta(row, 'narrow', NOW), '20 questions · Edited yesterday');
  assert.equal(s.sharedMeta(row, 'phone', NOW), 'Jo Patel · 20 questions · Edited yesterday');
  const one = { ...row, questionCount: 1, updatedAt: '2026-11-23T08:00:00' };
  assert.equal(s.sharedMeta(one, 'narrow', NOW), '1 question · Edited today');
  const old = { ...row, questionCount: null, updatedAt: '2026-11-03T08:00:00' };
  assert.equal(s.sharedMeta(old, 'narrow', NOW), 'Edited 3 Nov');
  assert.equal(
    s.sharedMeta({ ...row, sharedByLeft: true }, 'phone', NOW),
    'Jo Patel (left) · 20 questions · Edited yesterday'
  );
});

test('a refused share, stop or copy says what design §3.7 says, by the server code', () => {
  const refused = (status, code, message = 'The server said so') => ({ status, data: { code }, message });
  assert.equal(s.refusalWords(refused(409, 'QUIZ_ARCHIVED'), 'share'), 'Unarchive this quiz to share it.');
  assert.equal(s.refusalWords(refused(409, 'QUIZ_EMPTY'), 'share'), 'Add a question before sharing.');
  assert.equal(
    s.refusalWords(refused(409, 'NOT_IN_ORGANIZATION'), 'share'),
    'Only quizzes in an organisation can be shared.'
  );
  assert.equal(s.refusalWords(refused(404, 'QUIZ_NOT_SHARED'), 'copy'), 'This quiz is no longer shared.');
  assert.equal(s.refusalWords(refused(409, 'QUIZ_EMPTY'), 'copy'), 'This quiz has no questions to copy.');
  assert.equal(s.refusalWords(refused(403, 'ADMIN_ONLY'), 'unshare'), 'Only admins can do this.');
  assert.equal(
    s.refusalWords(refused(404, undefined, 'Quiz not found'), 'unshare'),
    'Quiz not found',
    'a quiz that is gone altogether keeps the server sentence'
  );
  assert.equal(
    s.refusalWords(refused(500, undefined, "That didn't work. Try again."), 'share'),
    "That didn't work. Try again."
  );
  assert.equal(s.refusalWords(refused(409, 'SOMETHING_NEW', 'Its own sentence'), 'copy'), 'Its own sentence');
});

test('a quiz that is not shared any more is told from the code alone', () => {
  assert.equal(s.isGone({ status: 404, data: { code: 'QUIZ_NOT_SHARED' } }), true);
  assert.equal(s.isGone({ status: 409, data: { code: 'QUIZ_EMPTY' } }), false);
  assert.equal(s.isGone({ status: 404, data: {} }), false, 'another 404 is not this one');
  assert.equal(s.isGone({ status: 500 }), false);
  assert.equal(s.isGone(undefined), false);
});

// The calls, against a stand-in server: what each one sends, and what a refusal says.
const calls = [];
let reply = {};
globalThis.__api = async (method, url, body) => {
  calls.push({ method, url, body });
  if (reply.error) throw reply.error;
  return { data: reply.data };
};
const answer = (data) => {
  calls.length = 0;
  reply = { data };
};
const refuse = (status, data) => {
  calls.length = 0;
  reply = { error: { response: { status, data } } };
};

test('share and stop sharing post to the quiz, and a refusal carries its words, status and data', async () => {
  answer({});
  await s.shareQuiz('q 1', { scope: 'everyone' });
  await s.shareQuiz('q2', { scope: 'people', userIds: ['u-jo', 'u-ana'] });
  await s.unshareQuiz('q1');
  assert.deepEqual(
    calls.map((call) => [call.method, call.url, call.body]),
    [
      ['post', '/api/quizzes/q%201/share', { scope: 'everyone', user_ids: [] }],
      ['post', '/api/quizzes/q2/share', { scope: 'people', user_ids: ['u-jo', 'u-ana'] }],
      ['post', '/api/quizzes/q1/unshare', undefined],
    ]
  );
  refuse(409, { detail: 'Quiz has no questions', code: 'QUIZ_EMPTY' });
  await assert.rejects(s.shareQuiz('q1', { scope: 'everyone' }), (error) => {
    assert.equal(error.message, 'Add a question before sharing.');
    assert.equal(error.status, 409);
    assert.equal(error.data.code, 'QUIZ_EMPTY');
    return true;
  });
  refuse(403, { detail: 'Only admins can do this.', code: 'ADMIN_ONLY' });
  await assert.rejects(s.unshareQuiz('q1'), { message: 'Only admins can do this.' });
  refuse(500, {});
  await assert.rejects(s.shareQuiz('q1', { scope: 'everyone' }), { message: "Couldn't save. Try again." });
  refuse(422, { detail: 'Some teachers are not members', code: 'RECIPIENTS_INVALID' });
  await assert.rejects(s.shareQuiz('q1', { scope: 'people', userIds: ['u-gone'] }), (error) => {
    assert.equal(error.data.code, 'RECIPIENTS_INVALID', 'the dialog words it, and reads the teachers again');
    return true;
  });
});

test("the Share dialog's save shares with everyone or chosen teachers, or stops sharing, by its scope", async () => {
  answer({});
  await s.setSharing('q1', { scope: 'everyone', userIds: [] });
  await s.setSharing('q1', { scope: 'people', userIds: ['u-jo'] });
  await s.setSharing('q1', { scope: 'none', userIds: [] });
  assert.deepEqual(
    calls.map((call) => [call.url, call.body]),
    [
      ['/api/quizzes/q1/share', { scope: 'everyone', user_ids: [] }],
      ['/api/quizzes/q1/share', { scope: 'people', user_ids: ['u-jo'] }],
      ['/api/quizzes/q1/unshare', undefined],
    ]
  );
  const stray = await s.setSharing('q1', { scope: 'everyone', userIds: ['u-jo'] });
  assert.deepEqual(stray, {});
  assert.deepEqual(calls.at(-1).body, { scope: 'everyone', user_ids: [] }, 'chosen teachers never go with everyone');
});

test("the editor's Share button finds who has a quiz in the library, by its saved title", async () => {
  answer({
    items: [
      { id: 'other', title: 'Fractions check', shared_with: null },
      {
        id: 'q1',
        title: 'Fractions check',
        shared_with: { kind: 'people', people: [{ user_id: 'u-jo', name: 'Jo Patel' }] },
      },
    ],
  });
  const current = await s.getQuizSharing('q1', 'Fractions check');
  assert.deepEqual(current, { kind: 'people', people: [{ id: 'u-jo', name: 'Jo Patel' }] });
  assert.match(calls[0].url, /^\/api\/quiz-library\?q=Fractions\+check&state=draft&state=ready/);
  assert.match(calls[0].url, /&limit=100$/);
  answer({ items: [{ id: 'q2', title: 'Fractions check', shared_with: null }] });
  assert.equal(await s.getQuizSharing('q2', 'Fractions check'), null, 'a quiz nobody has');
  answer({ items: [] });
  await assert.rejects(s.getQuizSharing('q1', 'Gone'), { message: "Couldn't open sharing. Try again." });
});

test("a copy goes to the active space by default, or to the organisation Personal's Copy to names", async () => {
  answer({ id: 'new1', title: 'Times tables (copy)', workspace_id: 'org-1' });
  assert.equal((await s.copyToSpace('q1', { name: 'Times tables (copy)' })).id, 'new1');
  await s.copyToSpace('q2', { name: 'Fractions', target: 'org-1' });
  assert.deepEqual(calls, [
    { method: 'post', url: '/api/quizzes/q1/copy', body: { new_title: 'Times tables (copy)', target: 'active' } },
    { method: 'post', url: '/api/quizzes/q2/copy', body: { new_title: 'Fractions', target: 'org-1' } },
  ]);
  refuse(404, { detail: 'This quiz is no longer shared.', code: 'QUIZ_NOT_SHARED' });
  await assert.rejects(s.copyToSpace('q1', { name: 'X' }), (error) => {
    assert.equal(error.message, 'This quiz is no longer shared.');
    assert.equal(s.isGone(error), true, 'the dialog can tell the list to read again');
    return true;
  });
});

test('the shared list is read from its own route and handed over as the app holds it', async () => {
  answer({
    items: [
      { id: 'a', title: 'Times tables', question_count: 20, shared_by_name: 'Jo Patel' },
      { id: 'b', title: 'Plant cells', question_count: 10, shared_by_name: 'Ana Diaz', shared_by_left: true },
    ],
  });
  const rows = await s.getSharedQuizzes();
  assert.deepEqual(
    calls.map((call) => [call.method, call.url]),
    [['get', '/api/quiz-library/shared']],
    "an admin asks for the same list: no screen uses the server's view=all"
  );
  assert.deepEqual(
    rows.map((row) => row.id),
    ['a', 'b']
  );
  refuse(500, {});
  await assert.rejects(s.getSharedQuizzes(), {
    message: "Couldn't load the shared quizzes. Check your connection, then try again.",
  });
});
