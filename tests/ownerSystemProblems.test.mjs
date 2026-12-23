// The open system problems on the Overview and Needs attention (Phase 1.69, SOT-2's test, design.md §3.3): with one
// open, it comes first, opens System health and the tile counts it; with none, both pages render as before. Also the
// S2.2 page check's fixes on these pages: Needs attention's chevron, the tile's no-break spaces and "1 teacher".
// Area: owner
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import React from 'react';
import ReactDOMServer from 'react-dom/server';

// Both pages with MUI, the router and React Query bundled, sharing this React; the owner API never answers, so each
// page shows the reply given as its query's starting data.
const dir = await mkdtemp(path.join(process.cwd(), '.system-problems-test-'));
after(() => rm(dir, { recursive: true, force: true }));
const outfile = path.join(dir, 'runtime.mjs');
await build({
  stdin: {
    contents: `export { default as OverviewPage } from './src/areas/owner/pages/OverviewPage.jsx';
export { default as ProblemsPage } from './src/areas/owner/pages/ProblemsPage.jsx';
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
const { OverviewPage, ProblemsPage, MemoryRouter, QueryClient, QueryClientProvider } = await import(
  pathToFileURL(outfile)
);

// React says layout effects (the router's, the header's) don't run in a render to text: true, and expected here.
const report = console.error;
console.error = (...args) => (/useLayoutEffect does nothing on the server/.test(args[0]) ? null : report(...args));

const h = React.createElement;
// `name` is the page's query ('overview' or 'problems'): its reply is the starting data whatever the range's query.
function render(Page, address, name, reply) {
  const client = new QueryClient();
  client.setQueryDefaults(['owner', name], { initialData: reply });
  const page = h(MemoryRouter, { initialEntries: [address] }, h(Page));
  return ReactDOMServer.renderToStaticMarkup(h(QueryClientProvider, { client }, page));
}
const text = (markup) =>
  markup
    .replace(/<style[^>]*>[\s\S]*?<\/style>/g, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
// The section holding a marker, whole.
function section(markup, marker) {
  const at = markup.indexOf(marker);
  assert.ok(at >= 0, `the page has ${marker}`);
  return markup.slice(markup.lastIndexOf('<section', at), markup.indexOf('</section>', at));
}
// A tile (Needs attention by default): its words, and whether it has the warning tone.
function tile(markup, label = 'Needs attention') {
  const at = markup.indexOf(`${label}</span><span class="owner-tile-value">`);
  assert.ok(at >= 0, `the page has the ${label} tile`);
  const anchor = markup.slice(markup.lastIndexOf('<a', at), markup.indexOf('</a>', at));
  return { words: text(anchor), warn: anchor.includes('owner-tile-warn') };
}
const count = (markup, pattern) => (markup.match(pattern) || []).length;
// Each system row's inside, in order.
const systemRows = (markup) =>
  [...markup.matchAll(/<a [^>]*data-mst="system-problem"[^>]*>([\s\S]*?)<\/a>/g)].map((m) => m[1]);

const year = new Date().getUTCFullYear();
const ago = (seconds) => new Date(Date.now() - seconds * 1000).toISOString();
const task = (n, kind = 'failed') => ({
  task_kind: 'assessment',
  task_id: `t${n}`,
  kind,
  reason_label: `Marking failed (${n})`,
  title: 'Year 6 science test',
  started_at: `${year}-12-1${n}T08:00:00Z`,
  opens: 'assessment',
  user_id: null,
});
// As S2.1 sends them: the checker's own problem first while its report is stale, then down before warning.
const SYSTEM = [
  {
    kind: 'checker',
    part: 'Health checker',
    line: "The health checker hasn't reported",
    effect: 'Last report 21 Dec, 09:08. The health page may be out of date.',
    todo: 'Check its cron line on the server, or whether the disk is full.',
    since: ago(720),
    severity: 'down',
  },
  {
    kind: 'stopped',
    part: 'Background helper',
    line: 'The background helper has stopped',
    effect: 'Last sign of life 09:17. Live quizzes can’t move on.',
    todo: 'Restart it, then check its log.',
    since: ago(4 * 86400 + 3600),
    severity: 'down',
  },
];
const NO_COUNTS = { failed: 0, partly_failed: 0, slow: 0, data_gap: 0 };
const overview = (extra = {}) => ({
  current: {
    calls: 12,
    people_active: 3,
    signups: { accounts: 1, teachers: 1, parents: 0, both: 0 },
    tasks: 4,
    cost_usd: '0.42',
    tokens: 12000,
  },
  previous: null,
  previous_start: null,
  complete_from: null,
  accounts: { accounts: 9 },
  problem_counts: { ...NO_COUNTS, failed: 2 },
  jobs: [],
  top_users: [],
  activity: [],
  cost_by_day: [],
  latest_problems: [task(1), task(2)],
  emails_waiting: { count: 2, oldest_at: `${year}-12-21T09:00:00Z` },
  ...extra,
});
const problems = (extra = {}) => ({
  counts: { ...NO_COUNTS, failed: 2, partly_failed: 1 },
  items: [task(1), task(2), task(3, 'partly_failed')],
  page_size: 50,
  total: 3,
  complete_from: null,
  ...extra,
});

test('Overview, system problems open: they lead the card, before the emails and the tasks, and open System health', () => {
  const markup = render(OverviewPage, '/owner', 'overview', overview({ system_problems: SYSTEM }));
  const card = section(markup, 'owner-attention-first');
  const places = ['data-mst="system-problem"', 'data-mst="emails-waiting"', 'href="/owner/assessments/t1"'].map(
    (marker) => card.indexOf(marker)
  );
  assert.ok(
    places.every((at) => at > 0),
    'every kind of row is there'
  );
  assert.deepEqual(
    [...places].sort((a, b) => a - b),
    places,
    'system problems, then the emails, then the tasks'
  );
  assert.equal(count(card, /data-mst="system-problem"/g), 2);
  assert.equal(count(card, /href="\/owner\/health"/g), 2, 'each opens System health');
  assert.match(
    text(card),
    /^Needs attention See all The health checker hasn't reported Down since .+ \(12 min\) The background helper has stopped Down since .+ \(4 d 1 h\) 2 emails waiting to send since 21 Dec, 09:00 Marking failed \(1\)/
  );
  assert.deepEqual(tile(markup), { words: 'Needs attention 4 2 system problems · 2 failed', warn: true });
  // No number ends a line without its word, and no line starts with " · " (S2.2's page check, finding 2).
  assert.match(markup, /2\u00a0system problems\u00a0· 2\u00a0failed/);
  // The Overview's rows have no chevron, as none of its card's rows has (finding 8).
  assert.doesNotMatch(card, /owner-problem-chevron|data-chevron/);
});

test('Overview, only a system problem: the card shows it, and the tile counts it rather than saying all is clear', () => {
  const quiet = { problem_counts: NO_COUNTS, latest_problems: [], emails_waiting: null };
  const markup = render(OverviewPage, '/owner', 'overview', overview({ ...quiet, system_problems: [SYSTEM[1]] }));
  assert.equal(count(section(markup, 'owner-attention-first'), /data-mst="system-problem"/g), 1);
  assert.doesNotMatch(markup, /Nothing needs attention/);
  assert.deepEqual(tile(markup), { words: 'Needs attention 1 1 system problem', warn: true });
});

// Phase 1.70 (design.md §3.9): an AI's problem says the action first, and one that asks nothing comes last, uncounted.
const AI = {
  kind: 'ai_silent',
  part: 'AI: Claude',
  line: "Claude isn't answering, so Gemini is doing its jobs",
  effect: 'People still get their results, but some take longer.',
  todo: 'Nothing now. MST goes back to Claude by itself.',
  since: ago(45 * 60),
  severity: 'info',
  action: 'Nothing to do now',
  link: null,
};
const OFTEN = {
  ...AI,
  kind: 'ai_often',
  line: '"Mark quiz answers" often needs its fallback',
  todo: 'Choose another model for this job.',
  since: ago(3 * 3600),
  severity: 'warning',
  action: 'Choose another model',
  link: { label: 'Change its model', address: '/owner/ai-models?change=quiz_marking' },
};

test('Overview, an AI needs the owner and another does not: the action first, and info last and not counted', () => {
  const markup = render(OverviewPage, '/owner', 'overview', overview({ system_problems: [OFTEN, AI] }));
  const card = section(markup, 'owner-attention-first');
  assert.match(
    text(card),
    /often needs its fallback Warning Choose another model · since .+ \(3 h\) 2 emails waiting .+ Marking failed \(2\) .+ Claude isn't answering, so Gemini is doing its jobs Info Nothing to do now · since .+ \(45 min\)$/
  );
  assert.match(card, /Choose another model\u00a0· since/, 'the dot never starts a line');
  assert.equal(count(card, /href="\/owner\/health"/g), 2, 'each opens System health, which has the link');
  assert.deepEqual(tile(markup), { words: 'Needs attention 3 1 system problem · 2 failed', warn: true });
});

test('Overview, only a problem that asks nothing: the card tells it, and the tile says the same', () => {
  const quiet = { problem_counts: NO_COUNTS, latest_problems: [], emails_waiting: null };
  const markup = render(OverviewPage, '/owner', 'overview', overview({ ...quiet, system_problems: [AI] }));
  assert.equal(count(section(markup, 'owner-attention-first'), /data-mst="system-problem"/g), 1);
  assert.deepEqual(tile(markup), { words: 'Needs attention 0 Nothing to do now', warn: false });
});

test('Overview, the system healthy: no system rows, and the card and tile as before', () => {
  const reply = overview();
  const markup = render(OverviewPage, '/owner', 'overview', reply);
  assert.equal(render(OverviewPage, '/owner', 'overview', { ...reply, system_problems: [] }), markup);
  assert.doesNotMatch(markup, /system-problem|\/owner\/health/);
  assert.deepEqual(tile(markup), { words: 'Needs attention 2 2 failed', warn: true });
  const clear = render(
    OverviewPage,
    '/owner',
    'overview',
    overview({ problem_counts: NO_COUNTS, latest_problems: [], emails_waiting: null })
  );
  assert.doesNotMatch(clear, /owner-attention-first/, 'no card with nothing to list');
  assert.deepEqual(tile(clear), { words: 'Needs attention 0 Nothing needs attention', warn: false });
});

test('Needs attention, system problems open: a card above the kind switch, each row opening System health', () => {
  const markup = render(ProblemsPage, '/owner/problems', 'problems', problems({ system_problems: SYSTEM }));
  const card = section(markup, 'data-mst="system-problems"');
  assert.ok(markup.indexOf('data-mst="system-problems"') < markup.indexOf('data-mst="owner-kind-all"'));
  assert.match(
    text(card),
    /^Open system problems The health checker hasn't reported Down since .+ \(12 min\) The background helper has stopped Down since .+ \(4 d 1 h\)$/
  );
  assert.equal(count(card, /href="\/owner\/health"/g), 2);
  // Each row ends with the table's chevron, after its chip, as the task rows below (S2.2's page check, finding 8).
  // Each row carries data-chevron="true": the chevron's column keys off it. Its line is never cut (owner-system-row).
  assert.equal(count(card, /<a [^>]*class="owner-problem-row owner-system-row"[^>]*data-chevron="true"[^>]*>/g), 2);
  const rows = systemRows(card);
  assert.equal(rows.length, 2);
  for (const row of rows) {
    assert.ok(row.indexOf('owner-problem-chevron') > row.indexOf('MuiChip-root'), 'the chevron ends the row');
  }
  // The switch's counts and the table stay as they were.
  assert.match(text(markup), /All 3 Failed 2 Partly failed 1 Slow 0 Data gaps 0/);
  assert.equal(count(markup, /href="\/owner\/assessments\/t\d"/g), 0, 'table rows open by click, as before');
  assert.equal(count(markup, /Marking failed \(\d\)/g), 3);
});

test("Needs attention lists the AIs' problems with their action too", () => {
  const markup = render(ProblemsPage, '/owner/problems', 'problems', problems({ system_problems: [OFTEN, AI] }));
  assert.match(
    text(section(markup, 'data-mst="system-problems"')),
    /Warning Choose another model · since .+ Info Nothing to do now · since .+ \(45 min\)$/
  );
});

test('Overview: the New sign-ups tile says "1 teacher", choosing each word by its count (S2.2 check, 12)', () => {
  assert.equal(
    tile(render(OverviewPage, '/owner', 'overview', overview()), 'New sign-ups').words,
    'New sign-ups 1 1 teacher · 0 parents'
  );
  const current = { ...overview().current, signups: { accounts: 3, teachers: 2, parents: 1, both: 0 } };
  const markup = render(OverviewPage, '/owner', 'overview', overview({ current }));
  assert.equal(tile(markup, 'New sign-ups').words, 'New sign-ups 3 2 teachers · 1 parent');
});

test('Needs attention, the system healthy: no card, and the page as before', () => {
  const reply = problems();
  const markup = render(ProblemsPage, '/owner/problems', 'problems', reply);
  assert.equal(render(ProblemsPage, '/owner/problems', 'problems', { ...reply, system_problems: [] }), markup);
  assert.doesNotMatch(markup, /system-problem|Open system problems|\/owner\/health/);
  assert.match(text(markup), /^Needs attention Failed, partly failed and slow tasks, and gaps in the records\./);
});
