// AI use, a task's page and the lists on the Overview and a user's page, from the real pages with made-up answers (Phase 1.70,
// design.md §3.7, §3.8, §5.6, §5.9): the work by job, model and user, the filters, what was billed, and the fallback's part.
// Area: owner
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import {
  call,
  failed,
  group,
  helped,
  PRICES,
  PRIYA,
  SONNET,
  summary,
  taskDetail,
  taskPage,
  TASKS,
} from './aiUseReply.mjs';

const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// MUI, the header, the range button, the chart and the section bar as plain elements, so a test reads and uses their props.
const MUI =
  'Alert Button Chip Popover Skeleton Table TableBody TableCell TableContainer TableHead TableRow TableSortLabel ToggleButton ToggleButtonGroup Tooltip';
const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': Object.fromEntries(MUI.split(' ').map((name) => [name, name])),
};
// The owner API: `server.answer(path, params)` is the test's own.
const standIns = {
  ownerApi: `export const server = { answer: null, asked: [] };
    export const ownerGet = async (path, params) => { server.asked.push([path, params]); return server.answer(path, params); };
    export const ownerSend = ownerGet;
    export const ownerError = (error) => error.message;`,
  PageHeader: "export default 'PageHeader';",
  RangeMenu: "export default 'RangeMenu';",
  ChartCard: "export default 'ChartCard';",
  SectionBar: "export default 'SectionBar';",
  css: '',
};
const PAGES = ['AiUsePage', 'AiTaskPage', 'OverviewPage', 'UserPage'];
const bundle = await build({
  stdin: {
    contents: `${PAGES.map((name) => `export { default as ${name} } from './src/areas/owner/pages/${name}';`).join('\n')}
export { server } from './src/areas/owner/ownerApi';
export { MemoryRouter, Route, Routes } from 'react-router-dom';
export { QueryClient, QueryClientProvider } from '@tanstack/react-query';`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: 'cjs',
  platform: 'node',
  jsx: 'automatic',
  write: false,
  logLevel: 'error',
  external: Object.keys(packages),
  define: {
    'import.meta.url': '"https://mst.invalid/app.js"',
    'import.meta.env.VITE_API_BASE_URL': '"https://mst.invalid"',
  },
  plugins: [
    {
      name: 'stand-ins',
      setup(b) {
        b.onResolve({ filter: /^@mui\/icons-material\// }, ({ path }) => ({ path, namespace: 'icon' }));
        b.onLoad({ filter: /.*/, namespace: 'icon' }, () => ({ contents: "export default 'svg';" }));
        b.onResolve({ filter: /(^|\/)(ownerApi|PageHeader|RangeMenu|ChartCard|SectionBar)$|\.css$/ }, ({ path }) => ({
          path: path.endsWith('.css') ? 'css' : path.split('/').pop(),
          namespace: 'stand-in',
        }));
        b.onLoad({ filter: /.*/, namespace: 'stand-in' }, ({ path }) => ({ contents: standIns[path] }));
      },
    },
  ],
});
const page = { exports: {} };
new Function('require', 'module', 'exports', bundle.outputFiles[0].text)((id) => packages[id], page, page.exports);
const { server, MemoryRouter, Route, Routes, QueryClient, QueryClientProvider, ...pages } = page.exports;
// Only now: React Query, loaded without a window, sets no timers that would keep the test alive.
globalThis.window = { addEventListener() {}, removeEventListener() {} };
globalThis.document = { title: '' };

const h = React.createElement;
const run = (work) => act(async () => work());
const settle = () => run(() => new Promise((done) => setTimeout(done, 5)));
const all = (view, match) => view.root.findAll((node) => typeof node.type === 'string' && match(node));
const byType = (view, type) => all(view, (node) => node.type === type);
// A node's words as they read: a chip as "[Fallback]", and a small line after " | ".
function words(node) {
  const read = (each) => {
    if (typeof each === 'string') return each;
    if (each.type === 'Chip') return ` [${each.props.label}]`;
    const inside = each.children.map(read).join('');
    const small = typeof each.type === 'string' && /\bowner-sub\b/.test(each.props.className || '');
    return small ? ` | ${inside}` : inside;
  };
  return read(node).replace(/\s+/g, ' ').trim();
}
const CELLS = ['td', 'th', 'TableCell'];
const cells = (row) => row.findAll((node) => CELLS.includes(node.type)).map(words);
const parts = (node) => node.children.map(words);

const DAYS = 'from=2026-12-01&to=2026-12-22';
const QUERY = { from: '2026-12-01', to: '2026-12-22' };
// What AI use asks for; `more` changes a summary, `tasks` and `problems` the other two answers.
const aiUse =
  ({ tasks = taskPage(), problems = 0, ...more } = {}) =>
  (path, params) => {
    if (path === '/ai/summary') return summary(params.group_by, more);
    if (path === '/ai/tasks') return tasks;
    return path === '/prices' ? PRICES : { total: problems, items: [] };
  };
async function open(name, path, address, answer) {
  Object.assign(server, { answer, asked: [] });
  let view;
  const router = h(
    MemoryRouter,
    { initialEntries: [address] },
    h(Routes, null, h(Route, { path, element: h(pages[name]) }))
  );
  await run(() => {
    view = create(h(QueryClientProvider, { client: new QueryClient() }, router));
  });
  await settle();
  return view;
}
const openAiUse = (more, filters = '') => open('AiUsePage', '/owner/ai', `/owner/ai?${DAYS}${filters}`, aiUse(more));
const openTask = (timeline, more) =>
  open('AiTaskPage', '/owner/ai/tasks/:task_kind/:task_id', '/owner/ai/tasks/assessment/t1', () =>
    taskDetail(timeline, more)
  );
const goes = (view) => byType(view, 'table')[0];
const rowsOf = (view, tag) => byType({ root: goes(view) }, tag).flatMap((part) => byType({ root: part }, 'tr'));
const by = async (view, key) => {
  await run(() => byType(view, 'ToggleButtonGroup')[0].props.onChange(null, key));
  await settle();
};
// A tile: its label, value and context.
const tiles = (view) =>
  Object.fromEntries(
    all(view, (node) => / owner-tile\b/.test(node.props.className || '')).map((tile) => {
      const [label, value, context = ''] = tile.children
        .flatMap((c) => (c.type === 'Tooltip' ? c.children : [c]))
        .map(words);
      return [label, `${value} | ${context}`];
    })
  );
const notes = (view) => all(view, (node) => node.props.className === 'owner-note').map(words);
const chips = (view) =>
  byType(view, 'Chip')
    .filter((chip) => chip.props.onDelete)
    .map((chip) => chip.props.label);
const links = (node) => byType({ root: node }, 'a').map((a) => a.props.href);

test('by job: every job, work whose job is not certain, and MST’s own checks, up to one total', async () => {
  const view = await openAiUse();
  assert.deepEqual(cells(rowsOf(view, 'thead')[0]), ['Job', '', 'AI tasks', 'Tokens', 'Estimated cost', 'Share']);
  assert.deepEqual(rowsOf(view, 'tbody').map(cells), [
    ["Mark students' work", '', '4', '3,220,800', '$6.96', '44%'],
    ['Quizzes [Older record]', '', '238', '1,854,040', '$4.10', '26%'],
    ['Mark quiz answers', '', '64', '2,877,000', '$2.75', '17%'],
    ['Write in red on the pages', '', '12', '48,000', '$2.08', '13%'],
    ["MST's own checks", '', '—', '12,400', '$0.02', '<1%'],
  ]);
  assert.deepEqual(cells(rowsOf(view, 'tfoot')[0]), ['Total', '', '318', '8,012,240', '$15.91', '100%']);
  assert.deepEqual(tiles(view), {
    'AI tasks': '318 | 1,908 AI calls',
    'Estimated cost': '$15.91 | ',
    Tokens: '8.01M | 2.67M cached',
    'Tasks to check': '0 | In 318 tasks',
  });
  // On live all of it was paid for, so no word about billing.
  assert.deepEqual(notes(view), []);
  assert.doesNotMatch(words(view.root), /billed/);
});

test('by model: each company in bold with its models, and what was done as the fallback', async () => {
  const view = await openAiUse();
  await by(view, 'model');
  assert.equal(cells(rowsOf(view, 'thead')[0])[0], 'Model');
  const rows = rowsOf(view, 'tbody');
  assert.deepEqual(
    rows.map((row) => cells(row).filter(Boolean).join(' · ')),
    [
      'Claude · 277 · 7,043,840 · $11.53 · 72%',
      'Claude Sonnet 5.6 · 145 · 4,573,500 · $10.01 · 63%',
      'Claude Haiku 5.5 · 127 · 2,257,940 · $0.87 · 5%',
      'Claude Opus 5.6 · 5 · 212,400 · $0.65 · 4%',
      'Gemini · 41 · 968,400 · $4.38 · 28%',
      'Gemini 3.8 Flash | $2.29 of it as the fallback · 29 · 920,400 · $2.30 · 14%',
      'Gemini 3 Pro Image · 12 · 48,000 · $2.08 · 13%',
    ]
  );
  assert.deepEqual(
    rows.map((row) => row.props.className || ''),
    [
      'owner-where-company',
      ...Array(3).fill('owner-where-link'),
      'owner-where-company',
      ...Array(2).fill('owner-where-link'),
    ]
  );
  assert.deepEqual(links(rows[5]), [
    `/owner/ai?${DAYS}&model=gemini-3.8-flash`,
    `/owner/ai?${DAYS}&model=gemini-3.8-flash&fallback=1`,
  ]);
});

test('by model: calls that reached no AI get a row only when it says something, and always count in the total', async () => {
  for (const [numbers, said, more] of [
    [[0, 0, 0], undefined],
    [[0, 0, 0], 'Model unknown · 0 · 0 · — · 0%', { cost_usd: null }],
    [[1, 900, 0], 'Model unknown · 1 · 900 · $0 · 0%'],
    [[0, 0, 2], 'Model unknown · 0 · 0 · $0.02 · <1%'],
  ]) {
    const view = await open('AiUsePage', '/owner/ai', `/owner/ai?${DAYS}`, (path, params) => {
      const reply = aiUse()(path, params);
      if (path !== '/ai/summary') return reply;
      if (params.group_by === 'model')
        reply.groups.push(group(null, 'Model unknown', numbers, { calls: 3, models: [], ...more }));
      return { ...reply, total: { ...reply.total, calls: 1911 } };
    });
    await by(view, 'model');
    const rows = rowsOf(view, 'tbody').map((row) => cells(row).filter(Boolean).join(' · '));
    assert.equal(rows.length, said ? 8 : 7);
    assert.equal(rows[7], said);
    // The page's sums are the server's own over every call, never a sum of the rows shown.
    assert.equal(tiles(view)['AI tasks'], '318 | 1,911 AI calls');
    assert.equal(tiles(view)['Estimated cost'], '$15.91 | ');
    assert.equal(cells(rowsOf(view, 'tfoot')[0])[4], '$15.91');
  }
});

test('while the next view loads, the last one stays whole, with its own heads and links', async () => {
  const view = await openAiUse();
  const answer = server.answer;
  // The table's first head, its rows, and where its second row goes.
  const shown = () => {
    const rows = rowsOf(view, 'tbody');
    return [cells(rowsOf(view, 'thead')[0])[0], rows.length, links(rows[1])[0]];
  };
  const job = ['Job', 5, `/owner/ai?${DAYS}&job=older%3Aquizzes`];
  const model = ['Model', 7, `/owner/ai?${DAYS}&model=claude-sonnet-5-6`];
  const user = ['User', 4, undefined];
  for (const [key, waiting, there] of [
    ['model', job, model],
    ['user', model, user],
    ['job', job, job], // it was read before, so there is nothing to wait for
  ]) {
    let release;
    const slow = new Promise((done) => (release = done));
    server.answer = (...asked) => slow.then(() => answer(...asked));
    await by(view, key);
    assert.equal(byType(view, 'ToggleButtonGroup')[0].props.value, key, 'the button shows the press at once');
    assert.deepEqual(shown(), waiting, `waiting for ${key}`);
    await run(release);
    await settle();
    assert.deepEqual(shown(), there, key);
  }
});

test('on the test set-up: what was really billed is beside every sum, and never has Claude’s work in it', async () => {
  const tasks = taskPage([{ ...TASKS[0], billed_usd: '0.08' }, { ...TASKS[2], billed_usd: '0.00' }, TASKS[1]]);
  const view = await openAiUse({ live: { claude: false }, tasks });
  assert.deepEqual(notes(view), ["Test set-up: Claude's work here isn't billed. Its costs show what it would cost."]);
  assert.equal(tiles(view)['Estimated cost'], '$15.91 | $4.38 of it billed');
  assert.equal(cells(rowsOf(view, 'tfoot')[0])[4], '$15.91 | $4.38 of it billed');
  assert.deepEqual(
    byType(view, 'TableRow')
      .slice(1)
      .map((row) => cells(row)[6]),
    ['$1.88 | $0.08 of it billed', '$0.13 | not billed', '$0.012']
  );
  await by(view, 'model');
  const [claude, , , , gemini, flash] = rowsOf(view, 'tbody').map((row) => cells(row)[4]);
  assert.deepEqual([claude, gemini, flash], ['$11.53 | not billed', '$4.38 | billed', '$2.30']);
});

test('by user: a name opens the user, its row keeps the page and filters it, and MST’s own checks are nobody', async () => {
  const view = await openAiUse();
  await by(view, 'user');
  const rows = rowsOf(view, 'tbody');
  assert.deepEqual(
    rows.map((row) => [cells(row)[0], links(row)[0], row.props['data-muted'] || '']),
    [
      ['Priya Shah', `/owner/users/${PRIYA}?${DAYS}`, ''],
      ['User unknown', undefined, 'true'],
      ['Tom Reed', `/owner/users/00000000-0000-4000-8000-000000000002?${DAYS}`, ''],
      ["MST's own checks", undefined, ''],
    ]
  );
  await run(() => rows[0].props.onClick());
  await settle();
  assert.deepEqual(chips(view), ['User: Priya Shah']);
});

test('the filters: a row adds its own, a chip says each and clears it, and the server gets them all', async () => {
  const label = { job_label: 'Mark quiz answers' };
  const view = await openAiUse(label, '&job=quiz_marking&page=3');
  assert.deepEqual(chips(view), ['Job: Mark quiz answers']);
  assert.equal(byType(view, 'ChartCard')[0].props.title, 'Mark quiz answers: estimated cost per day');
  assert.equal(tiles(view)['Tasks to check'], '0 | In all tasks', "problems aren't counted by job");
  await by(view, 'model');
  await run(() => rowsOf(view, 'tbody')[5].props.onClick()); // Gemini 3.8 Flash
  await settle();
  assert.deepEqual(chips(view), ['Job: Mark quiz answers', 'Model: Gemini 3.8 Flash']);
  const last = (path) => server.asked.filter(([asked]) => asked === path).at(-1)[1];
  const filters = { ...QUERY, job: 'quiz_marking', model: 'gemini-3.8-flash', fallback: undefined, user_id: undefined };
  assert.deepEqual(last('/ai/tasks'), { ...filters, sort: 'time', page: 1 }, 'from page 1 again');
  assert.equal(last('/ai/summary').model, 'gemini-3.8-flash');
  const [chip] = byType(view, 'Chip').filter((each) => /^Job/.test(each.props.label));
  await run(() => chip.props.onDelete());
  await settle();
  assert.deepEqual(chips(view), ['Model: Gemini 3.8 Flash']);

  const helpedOut = await openAiUse({}, '&fallback=1');
  assert.deepEqual(chips(helpedOut), ['Done by the fallback']);
  assert.ok(server.asked.filter(([path]) => /^\/ai/.test(path)).every(([, params]) => params.fallback === true));
});

test('the tasks: each one’s job, who did it, and the fallback’s part', async () => {
  const view = await openAiUse();
  const rows = byType(view, 'TableRow').slice(1).map(cells);
  assert.deepEqual(
    rows.map((row) => row.slice(1, 3)),
    [
      ['Marking: Year 9 Algebra test', "Mark students' work | Claude Sonnet 5.6, fallback used 2 times"],
      ['Quiz feedback: Photosynthesis', 'Mark quiz answers | Gemini 3.8 Flash [Fallback]'],
      ['Assessment set-up: Year 9 Algebra test', 'Write answer keys + 1 more | Claude Opus 5.6'],
      ['Quiz feedback: Rivers', 'Quizzes [Older record] | Gemini 3.7 Flash'],
    ]
  );
  assert.equal(rows[0].at(-2), '[Recovered]');
});

test('the tasks in a laptop’s window: a line breaks between its parts only, and a name that is cut is whole on hover', async () => {
  const user_name = 'alexandra.whitfield@example-school.org';
  const view = await openAiUse({ tasks: taskPage([{ ...TASKS[0], more_jobs: 1, billed_usd: '0.08', user_name }]) });
  assert.equal(byType(view, 'Table')[0].props.className, 'mst-table owner-table owner-table-tight');
  const row = byType(view, 'TableRow')[1];
  const whole = row.findAll((node) => /\bowner-whole\b/.test(node.props.className || ''));
  assert.deepEqual(whole.map(words), [
    "Mark students' work",
    '+ 1 more',
    'Claude Sonnet 5.6,',
    'fallback used 2 times',
    'of it billed',
  ]);
  const [name] = byType({ root: row }, 'a');
  assert.deepEqual([name.props.title, words(name)], [user_name, user_name]);
});

test('how cost is worked out: both companies, the tries that were not used, and what a cache costs', async () => {
  const view = await openAiUse();
  const [head] = all(view, (node) => node.props.className === 'owner-viewer-head');
  await run(() => head.props.onClick());
  await settle();
  const lines = byType(view, 'li').map(words);
  assert.equal(lines[0], 'Cost is an estimate from tokens and the list prices of Anthropic and Google, without VAT.');
  assert.match(lines[1], /With Claude, keeping something in the cache costs a little extra the first time\.$/);
  assert.match(lines[2], /can cost something too\. It's counted: \$0\.41 from 1 Dec to 22 Dec\.$/);
  const table = byType(view, 'table')[1];
  const [heads, ...rows] = byType({ root: table }, 'tr').map(cells);
  assert.equal(heads[6], 'Cache writing');
  assert.deepEqual(
    rows.map((row) => [row[0], ...row.slice(2)]),
    [
      ['Claude Haiku 5.5', '1 Dec 2026', '—', '$0.10', '$0.01', '$0.125', '$0.50', 'Anthropic · checked 22 Dec'],
      [
        'Claude Haiku 5.5 | When the input is over 100,000',
        '1 Dec 2026',
        '—',
        '$0.50',
        '$0.05',
        '$0.625',
        '$2.50',
        'Anthropic · checked 22 Dec',
      ],
      ['Gemini 3.8 Flash', '1 Dec 2026', '31 Dec 2026', '$0.50', '$0.05', '—', '$3.00', 'Google · checked 22 Dec'],
    ]
  );
});

test('the Overview and a user’s page list the jobs too, each opening its work', async () => {
  const groups = summary('job').groups;
  const none = { failed: 0, partly_failed: 0, slow: 0, data_gap: 0 };
  const current = {
    calls: 1908,
    people_active: 3,
    signups: { accounts: 0, teachers: 0, parents: 0, both: 0 },
    tasks: 318,
  };
  const overview = {
    current: { ...current, cost_usd: '15.91', tokens: 8012240 },
    previous: null,
    previous_start: null,
    complete_from: null,
    accounts: { accounts: 9 },
    problem_counts: none,
    jobs: groups,
    top_users: summary('user').groups,
    activity: [],
    cost_by_day: [],
    latest_problems: [],
  };
  const listed = (view, title) => {
    const [list] = all(view, (node) => node.props.className === 'owner-card owner-rank').filter((node) =>
      words(node).startsWith(title)
    );
    return all({ root: list }, (node) => /^owner-rank-row( |$)/.test(node.props.className || '')).map((row) => [
      words(row.children[0]),
      row.props.href,
    ]);
  };
  const view = await open('OverviewPage', '/owner', `/owner?${DAYS}`, () => overview);
  const jobs = [
    ["Mark students' work", `/owner/ai?${DAYS}&job=exam_marking`],
    ['Quizzes | Older record', `/owner/ai?${DAYS}&job=older%3Aquizzes`],
    ['Mark quiz answers', `/owner/ai?${DAYS}&job=quiz_marking`],
    ['Write in red on the pages', `/owner/ai?${DAYS}&job=red_ink`],
  ];
  assert.deepEqual(listed(view, 'Where the AI goes'), [...jobs, ["MST's own checks", undefined]]);
  assert.deepEqual(listed(view, 'Most AI use').at(-1), ["MST's own checks", undefined]);

  const user = {
    user_id: PRIYA,
    name: 'Priya Shah',
    email: 'priya@example.test',
    modes: ['parent'],
    sections: ['ai', 'problems'],
    created_at: '2026-11-02T08:00:00Z',
    last_active: null,
    ai_tasks: 4,
    cost_usd: '15.91',
    tokens: 8012240,
    problems: 0,
    ai_by_day: [],
    ai_by_job: groups.slice(0, 4),
    costliest_tasks: TASKS,
    latest_problems: [],
    complete_from: null,
  };
  const person = await open('UserPage', '/owner/users/:user_id', `/owner/users/${PRIYA}?${DAYS}`, () => user);
  const own = jobs.map(([name, to]) => [name, to.replace('&job', `&user_id=${PRIYA}&job`)]);
  assert.deepEqual(listed(person, 'By job'), own);
});

const happened = (view) => all(view, (node) => node.type === 'p' && node.props.className === 'owner-happened')[0];
const calls = (view) =>
  all(view, (node) => node.props.className === 'owner-call-head').map((head) => parts(head).slice(2));

test('a task the fallback helped with: the sentence, the tile, and its call after the one that failed', async () => {
  const main = call(SONNET, 'main');
  const timeline = [main, failed('busy'), helped('busy'), failed('busy'), helped('busy'), main, main];
  const view = await openTask(timeline);
  assert.equal(
    words(happened(view)),
    'Marked the assessment: 12 students, 144 answers, 1 held for the teacher. Claude Sonnet 5.6 did the work. It was too busy 2 times, so Gemini 3.8 Flash did those parts as the fallback.'
  );
  assert.deepEqual(byType(view, 'strong').map(words), ['Gemini 3.8 Flash did those parts as the fallback']);
  assert.equal(tiles(view)['AI calls'], '38 | 2 busy, done by the fallback');
  assert.deepEqual(calls(view).slice(0, 3), [
    ['Student 1 · Reading 1', 'Claude Sonnet 5.6', '14 s', '24,100', '$0.051', '[Answered]'],
    ['Student 1 · Reading 1', 'Claude Sonnet 5.6', '14 s', '0', 'No cost', '[AI busy]'],
    ['Student 1 · Reading 1', 'Gemini 3.8 Flash', '14 s', '24,100', '$0.051', '[Answered]', '[Fallback]'],
  ]);
  // The fallback's call opens to why it was asked.
  await run(() => all(view, (node) => node.props.className === 'owner-call-head')[2].props.onClick());
  const facts = all(view, (node) => node.type === 'dl')[0].children.map((row) => parts(row).join(': '));
  assert.deepEqual(facts.slice(0, 2), ['Why the fallback: The main AI was too busy', 'Input: 18,075 (12,050 cached)']);
});

test('a task that neither AI could do: its problem first, then what each one did', async () => {
  const last = helped('busy', { outcome: 'error', failure: 'too_slow', cost_usd: '0.004' });
  const view = await openTask([failed('busy'), last], { outcome: 'failed', problem: "The AI didn't answer in time." });
  assert.deepEqual(byType(view, 'Alert').map(words), ["The AI didn't answer in time."]);
  assert.equal(
    words(happened(view)),
    'Marking stopped. The assessment: 12 students, 144 answers. Neither AI could do it: Claude Sonnet 5.6 was too busy, and Gemini 3.8 Flash took too long.'
  );
  // MST stopped the second call: only Google's bill knows how far it got.
  assert.deepEqual(calls(view)[1].slice(4), ['| at least$0.004', '[Timed out]', '[Fallback]']);
});

test('a task’s cost on the test set-up, what Claude kept in its cache, and a chat with no words of its own', async () => {
  const kept = call(SONNET, 'main', { cost_status: 'estimate', cache_write_tokens: 4100 });
  const view = await openTask([kept], { billed_usd: '0.00', task_kind: 'chat_session', summary: {}, outcome: 'done' });
  assert.equal(tiles(view)['Estimated cost'], '$1.88 | Not billed');
  const contexts = all(view, (node) => node.props.className === 'owner-tile-context').map((node) => node.children[0]);
  assert.equal(contexts[2], 'In\u00a018,075 (12,050 cached)\u00a0· Out\u00a03,012\u00a0· Thinking\u00a03,013');
  assert.equal(calls(view)[0][4], '$0.051', 'an estimate is a cost too');
  assert.equal(
    words(happened(view)),
    "Claude Sonnet 5.6 did the work. Each call and what MST kept are below. Prompts aren't kept."
  );
  await run(() => all(view, (node) => node.props.className === 'owner-call-head')[0].props.onClick());
  assert.match(
    words(all(view, (node) => node.type === 'dl')[0]),
    /Input18,075 \(12,050 cached, 4,100 put in the cache\)/
  );
});
