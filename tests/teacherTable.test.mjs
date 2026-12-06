// The admin's teacher table and the teacher pop-up (Phase 1.52 S4.3; design §3.6, §3.7 and §5; SOT-6; lane B's S2.1 and S2.2
// replies): how a teacher and each tab are read, the rows with former teachers last, the count lines, a dash for no grade.
// Area: organizations
import test from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const standIns = {
  api: `export default { get: (url, config) => globalThis.__api('get', url, config) };`,
  queryCache: 'export const sessionGeneration = () => 3; export const invalidateTeacher = async () => {};',
};
const bundle = await build({
  stdin: {
    contents: `export * from './src/areas/organizations/teacherRules.js';
export { POPUP, TEACHERS } from './src/areas/organizations/orgWords.js';
export { getTeacherTab, getTeachers, readTeacher, readTeacherTab } from './src/services/organizationService.js';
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
const NB = String.fromCharCode(160); // a no-break space

// Lane B's reply, as the route sends it (S2.1).
const row = (extra = {}) => ({
  user_id: 'u-jo',
  name: 'Jo Patel',
  email: 'jo.patel@example.test',
  role: 'member',
  status: 'active',
  joined_at: '2026-11-22T09:00:00Z',
  is_you: false,
  classes: 4,
  pupils: 112,
  quizzes: 23,
  assessments: 9,
  ai_calls_30d: 311,
  ...extra,
});

test("a teacher is read as the table holds them, with this organisation's counts and the AI calls of 30 days", () => {
  assert.deepEqual(m.readTeacher(row()), {
    id: 'u-jo',
    name: 'Jo Patel',
    email: 'jo.patel@example.test',
    role: 'member',
    status: 'active',
    joinedAt: '2026-11-22T09:00:00Z',
    isYou: false,
    classes: 4,
    pupils: 112,
    quizzes: 23,
    assessments: 9,
    aiCalls: 311,
  });
  assert.equal(m.readTeacher(row({ status: 'removed' })).status, 'removed');
  assert.equal(m.readTeacher(row({ status: 'left' })).status, 'removed', 'leaving and removal are one state: former');
  assert.equal(m.readTeacher(row({ status: 'something' })).status, 'removed', 'any other word is a former teacher');
  assert.equal(m.readTeacher(row({ role: 'owner' })).role, 'admin');
  assert.equal(m.readTeacher(row({ ai_calls_30d: undefined, calls: 7 })).aiCalls, 7, 'design.md named it calls');
  assert.equal(m.readTeacher(row({ classes: undefined })).classes, 0);
  assert.equal(m.readTeacher({ user_id: 'x' }).status, 'active', 'a row with no status is a current teacher');
});

test('the teachers come from their own route, as { teachers } or a bare list', async () => {
  const seen = [];
  globalThis.__api = async (method, url) => {
    seen.push([method, url]);
    return { data: { teachers: [row(), row({ user_id: 'u-mike', name: 'Mike Okafor', status: 'removed' })] } };
  };
  const list = await m.getTeachers('org 1');
  assert.deepEqual(seen, [['get', '/api/organizations/org%201/teachers']]);
  assert.deepEqual(
    list.map((teacher) => [teacher.id, teacher.status]),
    [
      ['u-jo', 'active'],
      ['u-mike', 'removed'],
    ]
  );
  globalThis.__api = async () => ({ data: [row()] });
  assert.equal((await m.getTeachers('org-1')).length, 1);
});

test('former teachers come after the current ones, and the members fill in what the teachers read lacks', () => {
  const teachers = [
    m.readTeacher(row({ user_id: 'a', name: 'Ana', status: 'removed' })),
    m.readTeacher(row({ user_id: 'b', name: 'Bo' })),
    m.readTeacher(row({ user_id: 'c', name: 'Cy', status: 'removed' })),
    m.readTeacher(row({ user_id: 'd', name: 'Di' })),
  ];
  const rows = m.teacherRows(teachers, [
    { id: 'b', waitingInvites: 2 },
    { id: 'd', waitingInvites: 0 },
  ]);
  assert.deepEqual(
    rows.map((each) => each.id),
    ['b', 'd', 'a', 'c']
  );
  assert.equal(rows[0].waitingInvites, 2);
  assert.equal(rows[1].waitingInvites, 0);
  assert.equal(rows[2].waitingInvites, null, 'a former teacher has none to say');
  assert.equal(m.isFormer(rows[2]), true);
  assert.equal(m.isFormer(rows[0]), false);
});

test('while the counts load, or if they fail, the table still shows the members, with no counts', () => {
  const members = [
    { id: 'a', name: 'Sam', email: 's@example.test', role: 'admin', isYou: true, waitingInvites: 1 },
    { id: 'b', name: 'Jo', email: 'j@example.test', role: 'member', isYou: false, waitingInvites: 0 },
  ];
  const rows = m.teacherRows(null, members);
  assert.deepEqual(
    rows.map((each) => [each.id, each.status, each.classes, each.aiCalls]),
    [
      ['a', 'active', null, null],
      ['b', 'active', null, null],
    ]
  );
  assert.equal(m.figure(rows[0].classes), '—', 'a count that is not known is a dash');
  assert.deepEqual(m.teacherRows(null, undefined), []);
});

test('a phone card has two muted lines, each number held to its word', () => {
  const jo = m.readTeacher(row());
  assert.equal(m.factsLine(jo), `4${NB}classes · 112${NB}pupils · 23${NB}quizzes · 9${NB}assessments`);
  assert.equal(m.aiLine(jo), `311${NB}AI requests in the last 30 days`);
  const one = m.readTeacher(row({ classes: 1, pupils: 1, quizzes: 1, assessments: 1, ai_calls_30d: 0 }));
  assert.equal(m.factsLine(one), `1${NB}class · 1${NB}pupil · 1${NB}quiz · 1${NB}assessment`);
  assert.equal(m.aiLine(one), `0${NB}AI requests in the last 30 days`);
  assert.equal(m.figure(1234), '1,234');
});

test("the pop-up's line under the name says who they are and when they joined, or that they are a former member", () => {
  const at = (extra) => m.headerLine(m.readTeacher(row(extra)), NOW);
  assert.equal(at({}), 'jo.patel@example.test · joined 22 Nov');
  assert.equal(at({ role: 'admin' }), 'jo.patel@example.test · Admin · joined 22 Nov');
  assert.equal(at({ status: 'removed' }), 'jo.patel@example.test · Former member · joined 22 Nov');
  assert.equal(at({ status: 'left' }), 'jo.patel@example.test · Former member · joined 22 Nov', 'no Left: one word');
  assert.equal(at({ status: 'removed', role: 'admin' }), 'jo.patel@example.test · Former member · joined 22 Nov');
  assert.equal(at({ status: 'removed', joined_at: null }), 'jo.patel@example.test · Former member');
  assert.equal(at({ joined_at: null }), 'jo.patel@example.test');
  assert.equal(at({ joined_at: '2025-03-04T09:00:00Z' }), 'jo.patel@example.test · joined 4 Mar 2025');
});

test('a grade or an average is a percent, and a dash when nothing was graded: never 0 for none', () => {
  assert.equal(m.percentText(78.4), '78%');
  assert.equal(m.percentText(0), '0%', 'a real zero is a zero');
  assert.equal(m.percentText(null), '—');
  assert.equal(m.percentText(undefined), '—');
  assert.equal(m.percentText(NaN), '—');
});

test('each tab is read as the pop-up holds it: grades and averages that are null stay null', () => {
  const overview = m.readTeacherTab('overview', {
    tab: 'overview',
    teacher: row(),
    classes: [{ id: 'c1', name: 'Year 5 Maths', pupils: 28 }],
    truncated: false,
  });
  assert.equal(overview.teacher.pupils, 112);
  assert.deepEqual(overview.classes, [{ id: 'c1', name: 'Year 5 Maths', pupils: 28 }]);
  const pupils = m.readTeacherTab('pupils', {
    pupils: [
      { id: 'p1', name: 'Amara Lewis', classes: ['Year 5 Maths', 'Year 5 Science'], overall_grade: 78, results: 6 },
      { id: 'p2', name: 'Ben Carter', classes: ['Year 5 Maths'], overall_grade: null, results: 0 },
    ],
    truncated: true,
  });
  assert.deepEqual(
    pupils.rows.map((pupil) => [pupil.name, pupil.grade, pupil.results]),
    [
      ['Amara Lewis', 78, 6],
      ['Ben Carter', null, 0],
    ]
  );
  assert.equal(pupils.truncated, true);
  const quizzes = m.readTeacherTab('quizzes', {
    quizzes: [
      { id: 'q1', title: 'Fractions', runs: 2, average_percent: 50, last_run_at: '2026-11-20T09:00:00Z' },
      { id: 'q2', title: 'New', runs: 0, average_percent: null, last_run_at: null },
    ],
    truncated: false,
  });
  assert.deepEqual(quizzes.rows[1], { id: 'q2', title: 'New', runs: 0, average: null, lastRun: null });
  const assessments = m.readTeacherTab('assessments', {
    assessments: [
      { id: 'a1', title: null, class_name: null, marked: 1, average_percent: 75, created_at: '2026-11-12T09:00:00Z' },
    ],
    truncated: false,
  });
  assert.deepEqual(assessments.rows[0], {
    id: 'a1',
    title: '',
    className: '',
    marked: 1,
    average: 75,
    date: '2026-11-12T09:00:00Z',
  });
  assert.deepEqual(m.readTeacherTab('pupils', undefined), { rows: [], truncated: false });
});

test("a tab is asked for by its own route, one for the teacher's id and the tab's name", async () => {
  const seen = [];
  globalThis.__api = async (method, url) => {
    seen.push([method, url]);
    return { data: { pupils: [], truncated: false } };
  };
  const tab = await m.getTeacherTab('org-1', 'u jo', 'pupils');
  assert.deepEqual(seen, [['get', '/api/organizations/org-1/teachers/u%20jo/pupils']]);
  assert.deepEqual(tab, { rows: [], truncated: false });
});

test("the pupils' results heading names the teacher by first name", () => {
  assert.equal(m.firstName('Jo Patel'), 'Jo');
  assert.equal(m.firstName('  Mary Ann  Smith '), 'Mary');
  assert.equal(m.firstName('Cher'), 'Cher');
  assert.equal(m.firstName(''), '');
  assert.equal(m.firstName(undefined), '');
  assert.equal(m.POPUP.resultsFrom(m.firstName('Jo Patel')), 'Results from Jo');
});

test('the quizzes and the assessments run newest first, with the undated last and equal dates in their order', () => {
  const quizzes = [
    { id: 'a', lastRun: '2026-11-10T09:00:00Z' },
    { id: 'b', lastRun: null },
    { id: 'c', lastRun: '2026-11-20T09:00:00Z' },
    { id: 'd', lastRun: null },
    { id: 'e', lastRun: '2026-11-15T09:00:00Z' },
    { id: 'f', lastRun: '2026-11-15T09:00:00Z' },
  ];
  const ids = (list) => list.map((each) => each.id);
  assert.deepEqual(ids(m.newestFirst(quizzes, 'lastRun')), ['c', 'e', 'f', 'a', 'b', 'd']);
  assert.deepEqual(ids(quizzes), ['a', 'b', 'c', 'd', 'e', 'f'], 'the list that was read is not reordered');
  const assessments = [
    { id: 'x', date: '2026-11-12T09:00:00Z' },
    { id: 'y', date: '2026-11-14T09:00:00Z' },
    { id: 'z', date: 'not a date' },
  ];
  assert.deepEqual(
    ids(m.newestFirst(assessments, 'date')),
    ['y', 'x', 'z'],
    'a date that cannot be read counts as none'
  );
  assert.deepEqual(m.newestFirst([], 'date'), []);
});

test('searching the pupils matches every word of the name in any case, and a phone gives each pupil two lines', () => {
  const pupils = [
    { id: 'p1', name: 'Amara Lewis', classes: ['Year 5 Maths', 'Year 5 Science'], grade: 78, results: 6 },
    { id: 'p2', name: 'Ben Carter', classes: ['Year 5 Maths'], grade: null, results: 0 },
    { id: 'p3', name: 'Chloe Evans', classes: ['Year 6 Maths'], grade: 91, results: 1 },
  ];
  const ids = (text) => m.filterPupils(pupils, text).map((pupil) => pupil.id);
  assert.deepEqual(ids(''), ['p1', 'p2', 'p3']);
  assert.deepEqual(ids('  '), ['p1', 'p2', 'p3']);
  assert.deepEqual(ids('LEW'), ['p1']);
  assert.deepEqual(ids('ben car'), ['p2']);
  assert.deepEqual(ids('ben lewis'), []);
  assert.equal(m.SEARCH_OVER, 10, 'a search field from 11 pupils');
  assert.equal(m.pupilLine(pupils[0]), 'Year 5 Maths, Year 5 Science · Overall 78% · 6 results');
  assert.equal(m.pupilLine(pupils[1]), 'Year 5 Maths · Overall — · 0 results');
  assert.equal(m.pupilLine(pupils[2]), 'Year 6 Maths · Overall 91% · 1 result');
  assert.equal(m.dayText('2026-11-23T08:00:00', NOW), 'Today');
  assert.equal(m.dayText(null, NOW), '—');
});

test('the table and the pop-up say what design.md says', () => {
  const t = m.TEACHERS;
  assert.deepEqual(
    [t.teacher, t.classes, t.pupils, t.quizzes, t.assessments, t.ai, t.former],
    ['Teacher', 'Classes', 'Pupils', 'Quizzes', 'Assessments', 'AI requests · 30 days', 'Former member']
  );
  assert.deepEqual([t.removed, t.left, m.POPUP.removed, m.POPUP.left], [undefined, undefined, undefined, undefined]);
  const p = m.POPUP;
  assert.deepEqual([p.overview, p.pupils, p.quizzes, p.assessments], ['Overview', 'Pupils', 'Quizzes', 'Assessments']);
  assert.deepEqual(
    [p.ai, p.last30, p.classes, p.pupilsIn(28), p.searchPupils],
    ['AI requests', 'last 30 days', 'Classes', '28 pupils', 'Search pupils']
  );
  assert.deepEqual(
    [
      p.pupil,
      p.overall,
      p.resultsFrom('Jo'),
      p.quiz,
      p.runs,
      p.average,
      p.lastRun,
      p.assessment,
      p.class,
      p.marked,
      p.created,
    ],
    [
      'Pupil',
      'Overall grade',
      'Results from Jo',
      'Quiz',
      'Runs',
      'Average',
      'Last run',
      'Assessment',
      'Class',
      'Marked',
      'Created',
    ]
  );
  assert.equal(p.resultsFrom(''), 'Results', 'with no name to give, just Results');
  assert.deepEqual([p.results, p.date], [undefined, undefined], 'the bare Results and Date headings are gone');
  assert.equal(p.caption, "Overall grade comes from all the pupil's teachers here.");
  assert.deepEqual(
    [p.none.pupils, p.none.quizzes, p.none.assessments],
    ['No pupils yet', 'No quizzes yet', 'No assessments yet']
  );
  assert.equal(p.failed('Jo Patel'), "Couldn't load Jo Patel's details. Try again.");
  assert.deepEqual([p.tryAgain, p.close], ['Try again', 'Close']);
  assert.equal(p.truncated(500, 'pupils'), 'Showing the first 500 pupils.');
});

test('no word the quiz pages never show is in the teacher table or the pop-up', () => {
  const words = (group) =>
    Object.values(group).flatMap((value) =>
      typeof value === 'function'
        ? [value('Jo', 2)]
        : typeof value === 'object'
          ? Object.values(value)
          : [String(value)]
    );
  assert.deepEqual(m.neverShownIn([...words(m.TEACHERS), ...words(m.POPUP)].join(' ')), []);
});
