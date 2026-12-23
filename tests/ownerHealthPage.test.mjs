// The System health page rendered from the real component with stubbed replies (Phase 1.69, SOT-2, design.md §3.2,
// §4, §5): all working, open problems with warn values, a stale report, no report yet, and a long history. Spaces are
// compared after text(), which reads the no-break ones as spaces; the raw markup checks them where they matter.
// Area: owner
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import React from 'react';
import ReactDOMServer from 'react-dom/server';

// The page with MUI, the router and React Query bundled, sharing this React; the owner API is a stand-in that never
// answers, so the page shows only the reply put in its query's cache, under the hook's own key.
const dir = await mkdtemp(path.join(process.cwd(), '.health-page-test-'));
after(() => rm(dir, { recursive: true, force: true }));
const outfile = path.join(dir, 'runtime.mjs');
await build({
  stdin: {
    contents: `export { default as HealthPage } from './src/areas/owner/pages/HealthPage.jsx';
export { MemoryRouter } from 'react-router-dom';
export { QueryClient, QueryClientProvider } from '@tanstack/react-query';`,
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
      name: 'stand-ins',
      setup(b) {
        // Each icon's own file is CommonJS, which Node's rules import as an object; its ESM copy is the component.
        b.onResolve({ filter: /^@mui\/icons-material\/\w+$/ }, ({ path: icon, kind, resolveDir }) =>
          b.resolve(icon.replace('icons-material/', 'icons-material/esm/'), { kind, resolveDir })
        );
        b.onResolve({ filter: /(^|\/)ownerApi$/ }, () => ({ path: 'ownerApi', namespace: 'stand-in' }));
        b.onLoad({ filter: /.*/, namespace: 'stand-in' }, () => ({
          contents: 'export const ownerGet = () => new Promise(() => {}); export const ownerSend = ownerGet;',
        }));
      },
    },
  ],
  outfile,
  logLevel: 'error',
});
const { HealthPage, MemoryRouter, QueryClient, QueryClientProvider } = await import(pathToFileURL(outfile));

// React says layout effects (the router's, the header's) don't run in a render to text: true, and expected here.
const report = console.error;
console.error = (...args) => (/useLayoutEffect does nothing on the server/.test(args[0]) ? null : report(...args));

const h = React.createElement;
function render(reply) {
  const client = new QueryClient();
  if (reply) client.setQueryData(['owner', 'health', '/health', {}], reply);
  const page = h(MemoryRouter, { initialEntries: ['/owner/health'] }, h(HealthPage));
  return ReactDOMServer.renderToStaticMarkup(h(QueryClientProvider, { client }, page));
}
const text = (markup) =>
  markup
    .replace(/<style[^>]*>[\s\S]*?<\/style>/g, '')
    .replace(/<title>[^<]*<\/title>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
// A card's markup, from its title to the end of its section.
function card(markup, title) {
  const start = markup.indexOf(`>${title}</h2>`);
  assert.ok(start >= 0, `the page has a "${title}" card`);
  return markup.slice(start + 1, markup.indexOf('</section>', start));
}
// Each chip's colour and words, in order.
const chips = (markup) =>
  [...markup.matchAll(/MuiChip-color(\w+)[^"]*"[^>]*>[\s\S]*?<span class="MuiChip-label[^"]*">([^<]*)<\/span>/g)].map(
    (m) => `${m[2].replace(/&#x27;/g, "'")} (${m[1]})`
  );
const ago = (seconds) => new Date(Date.now() - seconds * 1000).toISOString();
const PARTS = [
  'App server',
  'Database',
  'Background helper',
  'Emails',
  'AI: Claude',
  'AI: Gemini',
  'Server',
  'Health checker',
];
const part = (name, extra = {}) => ({
  part: name,
  state: 'ok',
  since: ago(3 * 3600),
  detail: name === 'App server' ? 'Up since 18 Oct' : '',
  checked_at: ago(40),
  age_s: 40,
  current: true,
  ...extra,
});
const value = (amount, extra = {}) => ({ value: amount, checked_at: ago(40), age_s: 40, current: true, ...extra });
const healthy = (extra = {}) => ({
  checked_at: ago(40),
  age_s: 40,
  stale: false,
  never_run: false,
  problems: [],
  parts: PARTS.map((name) => part(name)),
  waits: Object.fromEntries(['marking', 'typed_answers', 'homework', 'emails'].map((key) => [key, value(0)])),
  limits: {
    connections_account: value(7, {
      limit: 60,
      line: 48,
      by_process: [
        { process: 'api', part: 'App server', count: 5 },
        { process: 'teacher-worker', part: 'Background helper', count: 1 },
        { process: 'alerts', part: 'Health checker', count: 1 },
      ],
    }),
    connections_all: value(20, { limit: 97, line: 77 }),
    disk: value(63, { line: 85 }),
    memory: value(41.5, { line: null }),
    backup: value(ago(8 * 3600 + 60), { line_h: 26 }),
    certificate: value('2099-02-16T12:00:00Z', { line_d: 14 }),
  },
  ping: { at: ago(40), result: 'success', reached: true, age_s: 40 },
  run: { seconds: 2.4, skipped: [] },
  incidents: [],
  ...extra,
});

test('all working: the cards in order, every part Working, every wait "None", and the limits in their words', () => {
  const markup = render(healthy());
  const words = text(markup);
  assert.match(words, /^System health Checked every minute · last check 40 s ago/);
  assert.doesNotMatch(markup, /health-banner/, 'no banner');
  const titles = ['Open problems', 'Parts', 'Waiting work', 'Limits', 'Last 30 days'];
  const places = titles.map((title) => markup.indexOf(`>${title}</h2>`));
  assert.deepEqual(
    [...places].sort((a, b) => a - b),
    places,
    'the cards in design.md §3.2 order'
  );
  assert.equal(text(card(markup, 'Open problems')), 'Open problems All parts working');
  assert.deepEqual(
    chips(card(markup, 'Parts')),
    PARTS.map(() => 'Working (Success)')
  );
  assert.match(
    text(card(markup, 'Parts')),
    /Health checker Working since .+ Last check 40 s ago · outside watcher pinged$/
  );
  assert.equal(
    text(card(markup, 'Waiting work')),
    'Waiting work Marking jobs waiting None Typed answers waiting for the AI None Homework past its deadline, still ' +
      'open None Emails waiting to send None Failed tasks are in Needs attention'
  );
  assert.match(card(markup, 'Waiting work'), /href="\/owner\/problems"/);
  assert.match(
    text(card(markup, 'Limits')),
    /^Limits Database connections, app account 7 of 60 App server 5 · Background helper 1 · Health checker 1 Database connections, all 20 of 97 Disk 63% used Memory 42% free Last backup .+ \(8 h( 1 min)? ago\) Certificate valid until 16 Feb 2099$/
  );
  assert.doesNotMatch(markup, /data-over|data-quiet/, 'nothing warn, nothing quiet');
  assert.doesNotMatch(markup, /owner-health-stale/, 'no stale line on a fresh report');
  assert.match(text(card(markup, 'Last 30 days')), /No problems in the last 30 days\.$/);
});

test('problems open: Down before Warning with what to do, warn values with the icon, and the history', () => {
  const stopped = {
    kind: 'stopped',
    part: 'Background helper',
    line: 'The background helper has stopped',
    effect: 'Last sign of life 09:17. Live quizzes can’t move on.',
    todo: 'Restart it, then check its log.',
    since: ago(4 * 86400 + 3600),
    severity: 'down',
  };
  const disk = { ...stopped, kind: 'disk', part: 'Server', line: 'The disk is nearly full', effect: '87% used.' };
  const reply = healthy({
    problems: [stopped, { ...disk, todo: 'Free some space, old logs first.', since: ago(600), severity: 'warning' }],
    parts: PARTS.map((name) =>
      name === 'Emails'
        ? part(name, { checked_at: ago(900), current: false })
        : part(name, name === 'Background helper' ? { state: 'down' } : {})
    ),
    ping: { at: ago(40), result: 'success', reached: false, age_s: 40 },
    incidents: [
      {
        id: 'a',
        opened_at: ago(4 * 86400),
        closed_at: null,
        kind: 'stopped',
        part: 'Background helper',
        line: stopped.line,
        severity: 'down',
        emails: [{ type: 'problem', at: ago(4 * 86400 - 60), result: 'trying' }],
      },
      {
        id: 'b',
        opened_at: ago(9 * 86400),
        closed_at: ago(9 * 86400 - 754),
        kind: 'disk',
        part: 'Server',
        line: disk.line,
        severity: 'warning',
        emails: [{ type: 'problem', at: ago(9 * 86400 - 60), result: 'sent' }],
      },
    ],
  });
  reply.waits.marking = value(4, { oldest_s: 1500, over: true });
  reply.limits.connections_account = { ...reply.limits.connections_account, value: 50, over: true };
  reply.limits.memory = { ...reply.limits.memory, over: true };
  const markup = render(reply);
  const problems = card(markup, 'Open problems');
  assert.deepEqual(chips(problems), ['Down (Error)', 'Warning (Warning)']);
  assert.match(
    text(problems),
    /^Open problems Down The background helper has stopped since .+ \(4 d 1 h\) Last sign of life 09:17\. Live quizzes can’t move on\. What to do: restart it, then check its log\. Warning The disk is nearly full since .+ \(10 min\) 87% used\. What to do: free some space, old logs first\.$/
  );
  // The label "What to do:" is its own 600-weight span, so the action stands out (S2.2's page check, finding 7), and
  // "(4 d 1 h)" can't break inside (finding 2).
  assert.match(problems, /<span class="owner-health-todo">What to do:<\/span> restart it, then check its log\.<\/p>/);
  assert.equal((problems.match(/class="owner-health-todo">What to do:</g) || []).length, 2);
  assert.match(problems, /\(4\u00a0d\u00a01\u00a0h\)/);
  const parts = card(markup, 'Parts');
  assert.deepEqual(chips(parts), [
    'Working (Success)',
    'Working (Success)',
    'Down (Error)',
    "Couldn't check (Default)",
    'Working (Success)',
    'Working (Success)',
    'Working (Success)',
    'Warning (Warning)',
  ]);
  assert.match(
    text(parts),
    /Emails Couldn't check Last checked (\d\d:\d\d|.+, \d\d:\d\d) AI/,
    'no old detail as current'
  );
  assert.match(text(parts), /Health checker Warning Last check 40 s ago · outside watcher not reached$/);
  // Over the line: warn ink and the warning icon; memory never.
  const over = [...markup.matchAll(/<dd data-over="true">[\s\S]*?<\/dd>/g)].map((m) => text(m[0]));
  assert.deepEqual(over, ['4 · oldest 25 min', '50 of 60']);
  assert.equal((markup.match(/<title>Past its alert line<\/title>/g) || []).length, 2);
  const history = card(markup, 'Last 30 days');
  assert.match(
    text(history),
    /Started \(UTC\) Problem Part Lasted Emailed .+ The background helper has stopped Background helper Still open Trying again .+ The disk is nearly full Server 12 min .+, \d\d:\d\d$/
  );
  assert.match(history, /data-tone="warn">Still open</);
  assert.match(history, /data-tone="quiet">Trying again</);
});

// Phase 1.70 (design.md §3.9, §5.7): the two AIs' parts, a problem that asks nothing, and the link to where to do it.
test("the two AIs: each one's own state, grey for what asks nothing, and a link after what to do", () => {
  const credit = {
    kind: 'ai_account',
    part: 'AI: Claude',
    line: "Claude's account has no credit left, so Gemini is doing its jobs",
    effect: 'People still get their results, but some take longer.',
    todo: 'Add credit to your Claude account.',
    since: ago(600),
    severity: 'warning',
    action: 'Add credit',
    link: { label: 'Open Claude billing', address: 'https://platform.claude.com/spending/billing' },
  };
  const often = {
    ...credit,
    kind: 'ai_often',
    line: '"Mark quiz answers" often needs its fallback',
    todo: 'Choose another model for this job.',
    link: { label: 'Change its model', address: '/owner/ai-models?change=quiz_marking' },
  };
  const silent = {
    ...credit,
    kind: 'ai_silent',
    part: 'AI: Gemini',
    line: "Gemini isn't answering, so there's no fallback",
    todo: 'Nothing now. MST tries Gemini again every minute.',
    severity: 'info',
    link: null,
  };
  const states = { 'AI: Claude': 'warning', 'AI: Gemini': 'not_answering' };
  const reply = healthy({
    problems: [credit, often, silent],
    parts: PARTS.map((name) => part(name, name in states ? { state: states[name], detail: 'Main AI.' } : {})),
  });
  const markup = render(reply);
  const problems = card(markup, 'Open problems');
  assert.deepEqual(chips(problems), ['Warning (Warning)', 'Warning (Warning)', 'Info (Default)']);
  assert.match(
    text(problems),
    /What to do: add credit to your Claude account\. Open Claude billing Warning .+ What to do: choose another model for this job\. Change its model Info .+ What to do: nothing now\. MST tries Gemini again every minute\.$/
  );
  // An AI company's page opens in a new tab and says so with the icon; a page of the panel opens here.
  const links = [...problems.matchAll(/<a class="owner-link"([^>]*)>([\s\S]*?)<\/a>/g)];
  assert.equal(links.length, 2);
  const [[outside, , outsideInside], [inside]] = links;
  assert.match(outside, /href="https:\/\/platform\.claude\.com\/spending\/billing"/);
  assert.match(outside, /target="_blank"/);
  assert.match(outside, /rel="noopener noreferrer"/);
  assert.match(outsideInside, /^Open Claude billing .*data-testid="OpenInNewRoundedIcon"/s);
  assert.match(inside, /href="\/owner\/ai-models\?change=quiz_marking"/);
  assert.doesNotMatch(inside, /target=|<svg/);
  assert.deepEqual(chips(card(markup, 'Parts')).slice(4, 6), ['Warning (Warning)', 'Not answering (Default)']);
});

test('a stale report: the banner, the checker shown only there, and "Couldn\'t check" once a card', () => {
  const missed = { checked_at: ago(720), age_s: 720, current: false };
  const checker = {
    kind: 'checker',
    part: 'Health checker',
    line: "The health checker hasn't reported",
    effect: 'Last report 21 Dec, 09:08. The health page may be out of date.',
    todo: 'Check its cron line on the server, or whether the disk is full.',
    since: ago(720),
    severity: 'down',
  };
  // As S2.1's reader sends it: once the report is stale, no part or value is current.
  const reply = healthy({ checked_at: ago(720), age_s: 720, stale: true, problems: [checker] });
  reply.parts = reply.parts.map((row) => ({ ...row, ...missed }));
  for (const group of [reply.waits, reply.limits]) {
    for (const key of Object.keys(group)) group[key] = { ...group[key], ...missed };
  }
  reply.waits.marking.value = 3;
  const markup = render(reply);
  assert.match(
    text(markup),
    /^System health Checked every minute · last check 12 min ago The health checker hasn't reported since (\d\d:\d\d|.+, \d\d:\d\d) \(12 min ago\), so this page may be out of date\. What to do: check its cron line on the server, or whether the disk is full\. Open problems/
  );
  assert.match(
    text(card(markup, 'Open problems')),
    /^Open problems Couldn't check · last (\d\d:\d\d|.+, \d\d:\d\d): none open$/
  );
  assert.doesNotMatch(card(markup, 'Open problems'), /owner-all-clear/, 'never all clear on an old report');
  assert.deepEqual(chips(card(markup, 'Parts')), [
    ...PARTS.slice(0, -1).map(() => "Couldn't check (Default)"),
    'Down (Error)',
  ]);
  assert.match(text(card(markup, 'Parts')), /Health checker Down since .+ Last check 12 min ago$/);
  // Waiting work and Limits say it once, under the title, and keep each last value, quiet (S2.2's page check, finding 6).
  assert.match(
    text(card(markup, 'Waiting work')),
    /^Waiting work Couldn't check · last (\d\d:\d\d|.+, \d\d:\d\d) Marking jobs waiting 3 Typed answers waiting for the AI None /
  );
  assert.match(
    text(card(markup, 'Limits')),
    /^Limits Couldn't check · last (\d\d:\d\d|.+, \d\d:\d\d) Database connections, app account 7 of 60 Database connections, all 20 of 97 Disk 63% used /
  );
  for (const title of ['Waiting work', 'Limits']) {
    assert.equal((text(card(markup, title)).match(/Couldn't check/g) || []).length, 1, `${title} says it once`);
  }
  assert.equal((markup.match(/data-quiet="true"/g) || []).length, 10, 'all 4 waits and 6 limits');
  assert.doesNotMatch(text(card(markup, 'Limits')), /App server 5/, "an old share isn't shown as current");
});

test('no report yet: the never-run banner, "Not checked yet", and "Couldn\'t check", never 0 or all clear', () => {
  const markup = render({
    checked_at: null,
    age_s: null,
    stale: true,
    never_run: true,
    problems: [
      {
        kind: 'checker',
        part: 'Health checker',
        line: "The health checker hasn't reported yet",
        effect: '',
        todo: 'Check its cron line, and the folder it writes to.',
        since: null,
        severity: 'down',
      },
    ],
    parts: [],
    waits: {},
    limits: {},
    ping: null,
    run: null,
    incidents: [],
  });
  assert.match(
    text(markup),
    /^System health Not checked yet The health checker hasn't reported yet\. What to do: check its cron line, and the folder it writes to\. Open problems Couldn't check Parts Couldn't check Waiting work/
  );
  assert.equal((text(card(markup, 'Waiting work')).match(/Couldn't check/g) || []).length, 4);
  assert.equal((text(card(markup, 'Limits')).match(/Couldn't check/g) || []).length, 6);
  assert.doesNotMatch(markup, /All parts working|None</);
  // No clean month that nobody checked (S2.2's page check, finding 4), and no stale line without a last check.
  assert.match(text(card(markup, 'Last 30 days')), /No checks yet\.$/);
  assert.doesNotMatch(markup, /owner-health-stale|No problems in the last 30 days/);
});

test('loading: the header and the skeleton; a long history: 50 rows a page', () => {
  assert.match(text(render(null)), /^System health Checked every minute$/);
  assert.match(render(null), /MuiSkeleton/);
  const incidents = Array.from({ length: 120 }, (_, n) => ({
    id: `restart/Server/${n}`,
    opened_at: ago(3600 * (n + 1)),
    closed_at: ago(3600 * (n + 1) - 120),
    kind: 'server',
    part: 'Server',
    line: 'The server restarted',
    severity: 'warning',
    emails: [{ type: 'problem', at: ago(3600 * (n + 1)), result: 'quiet' }],
  }));
  const history = card(render(healthy({ incidents })), 'Last 30 days');
  assert.equal((text(history).match(/The server restarted/g) || []).length, 50);
  assert.match(text(history), /1–50 of 120 Previous Next$/);
  assert.equal((history.match(/data-tone="quiet">Not emailed</g) || []).length, 50);
});
