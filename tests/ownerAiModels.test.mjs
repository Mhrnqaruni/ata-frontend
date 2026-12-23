// The page AI models rendered from the real component with a made-up reply (Phase 1.70, design.md §3.2, §3.3, §4, §5.2, §5.3):
// the two AIs' notes in every state, the jobs' rows, the total, and what the page leaves out when it could only be refused.
// Area: owner
import test, { after } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import React from 'react';
import ReactDOMServer from 'react-dom/server';
import { claudeNote, dollars, geminiNote } from '../src/areas/owner/aiModels/modelWords.js';
import { cost } from '../src/areas/owner/format.js';
import { coveredBy, G37, G38, HAIKU, jobsIn, OLD, OPUS, reply, SONNET, YEAR } from './aiModelsReply.mjs';

// The page with MUI, the router and React Query bundled, sharing this React; the owner API is a stand-in that never
// answers, so the page shows only the reply put in its query's cache, under the hook's own key.
const dir = await mkdtemp(path.join(process.cwd(), '.ai-models-page-test-'));
after(() => rm(dir, { recursive: true, force: true }));
const outfile = path.join(dir, 'runtime.mjs');
await build({
  stdin: {
    contents: `export { default as AiModelsPage } from './src/areas/owner/pages/AiModelsPage.jsx';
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
          contents:
            'export const ownerGet = () => new Promise(() => {}); export const ownerSend = ownerGet;' +
            " export const ownerError = () => '';",
        }));
      },
    },
  ],
  outfile,
  logLevel: 'error',
});
const { AiModelsPage, MemoryRouter, QueryClient, QueryClientProvider } = await import(pathToFileURL(outfile));

// React says layout effects (the router's, the header's) don't run in a render to text: true, and expected here.
const report = console.error;
console.error = (...args) => (/useLayoutEffect does nothing on the server/.test(args[0]) ? null : report(...args));

const KEY = ['owner', 'ai-models', '/ai-models', {}];
const h = React.createElement;
function render(data, prepare = () => {}) {
  const client = new QueryClient({ defaultOptions: { queries: { retryOnMount: false } } });
  if (data) client.setQueryData(KEY, data);
  prepare(client);
  const page = h(MemoryRouter, { initialEntries: ['/owner/ai-models'] }, h(AiModelsPage));
  return ReactDOMServer.renderToStaticMarkup(h(QueryClientProvider, { client }, page));
}
const text = (markup) =>
  markup
    .replace(/<style[^>]*>[\s\S]*?<\/style>/g, '')
    .replace(/<title>[^<]*<\/title>/g, '')
    .replace(/<\/?(a|b|span|strong)\b[^>]*>/g, '') // inside a line: no space of their own
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x27;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();
const between = (markup, start, end) => {
  const from = markup.indexOf(start);
  assert.ok(from >= 0, `the page has ${start}`);
  return markup.slice(from, markup.indexOf(end, from));
};
const card = (markup, name) => between(markup, `data-mst="ai-${name}"`, '</section>').replace(/^[^>]*>/, '');
// A job's cells, by its name: [job, model, button, average cost, last 30 days], each line of a cell apart.
function cells(markup, name) {
  const row = markup.split('<tr').find((each) => each.includes(`>${name.replace(/'/g, '&#x27;')}<`));
  assert.ok(row, `the table has ${name}`);
  return row
    .split(/<t[hd]\b[^>]*>/)
    .slice(1)
    .map((cell) => text(cell.replace(/<span class="owner-jobs-small"/g, '<br/>|<br/><span')));
}
const buttons = (markup) => [...markup.matchAll(/<button[^>]*aria-label="([^"]+)"/g)].map((m) => text(m[1]));

const NOW = Date.parse(`${YEAR}-12-22T03:31:00Z`);
const SINCE = `${YEAR}-12-22T02:48:00Z`;
const ME = 'owner@example.test';
// The two notes when Claude (or Gemini) is in this state.
const notes = (claude, gemini = {}, change = () => {}) => {
  const data = reply((each) => {
    Object.assign(each.claude, claude);
    Object.assign(each.gemini, gemini);
    change(each);
  });
  return [claudeNote(data, ME, NOW), geminiNote(data, NOW)];
};
const ALL_BY_GEMINI = 'Doing all 16 jobs since 02:48. Paid through Google Cloud.';
const SHARE = 'Does 2 of the 16 jobs, and is the fallback for 14. Paid through Google Cloud.';

test('both AIs work: each card has its chip, its share of the jobs and who pays for it', () => {
  const page = render(reply());
  assert.equal(
    text(card(page, 'claude')),
    'Claude Working Switch off Does 14 of the 16 jobs. Paid through your Claude account.'
  );
  assert.equal(text(card(page, 'gemini')), `Gemini Working ${SHARE}`);
  assert.match(text(page), /^AI models Which AI does each job\. Costs are estimates, without VAT\./);
});

test('Claude in trouble: why, since when, what people notice and what the owner does', () => {
  const usual = 'Gemini is doing its jobs. People still get their results, but some take longer.';
  const itself = 'Nothing to do: MST goes back to Claude by itself.';
  for (const [reason, words] of [
    ['busy', 'Too busy'],
    ['too_slow', 'Too slow'],
    ['unreachable', 'No answer'],
  ]) {
    const [claude, gemini] = notes({ state: 'not_answering', reason, since: SINCE });
    assert.deepEqual(claude, { text: `${words} since 02:48. ${usual} ${itself}` });
    assert.equal(gemini.text, ALL_BY_GEMINI);
  }
  const account = (reason, extra) => notes({ state: 'warning', reason, since: SINCE, ...extra })[0];
  const billing = { label: 'Open Claude billing', href: 'https://platform.claude.com/spending/billing' };
  assert.deepEqual(account('credit'), {
    text: 'No credit left since 02:48. Gemini is doing its jobs. Add credit, and MST goes back to Claude by itself.',
    link: billing,
  });
  assert.deepEqual(account('limit'), {
    text:
      "It refuses MST's calls since 02:48, most likely because your account reached its spending limit. " +
      'Gemini is doing its jobs. Check the limit, and MST goes back to Claude by itself.',
    link: billing,
  });
  const refuses =
    "Refuses MST's key since 02:48. Gemini is doing its jobs. Give Claude a new key, and MST goes back to it by itself.";
  assert.deepEqual(account('key'), { text: refuses, opens: 'Give a new key' });
  const signedOut =
    'Not signed in since 02:48. Gemini is doing its jobs. Sign in again, and MST goes back to Claude by itself.';
  assert.deepEqual(account('signed_out'), { text: signedOut, opens: 'How to sign in' });
  // A server with no command for it has nothing to open.
  assert.deepEqual(account('key', { sign_in: null }), { text: refuses, opens: undefined });
  // Gemini is down too, so it isn't said to help.
  assert.equal(
    notes({ state: 'down', reason: 'signed_out', since: SINCE }, { state: 'down', reason: 'busy', since: SINCE })[0]
      .text,
    'Not signed in since 02:48. Sign in again, and MST goes back to Claude by itself.'
  );
  // The test login's own limit asks for nothing, so there's no link to a bill.
  assert.deepEqual(notes({ state: 'not_answering', reason: 'limit', since: SINCE, billed: false })[0], {
    text:
      'The test login has used up its limit since 02:48. Gemini is doing its jobs. ' +
      'Nothing to do: MST goes back to Claude by itself when the limit starts again.',
  });
  assert.match(
    notes({ state: 'not_answering', reason: 'busy', since: `${YEAR}-12-21T23:50:00Z` })[0].text,
    /^Too busy since 21 Dec, 23:50\./
  );
});

test('one model in trouble is named, and the rest of Claude goes on', () => {
  const partly = (models, reason) => notes({ state: 'partly', reason, since: SINCE, models });
  assert.equal(
    partly([OPUS], 'busy')[0].text,
    'Claude Opus 5.6: too busy since 02:48. Gemini is doing its job. ' +
      'People still get their results, but some take longer. Nothing to do: MST goes back to it by itself.'
  );
  assert.equal(partly([OPUS], 'busy')[1].text, SHARE);
  assert.match(
    partly([SONNET], 'unreachable')[0].text,
    /^Claude Sonnet 5\.6: no answer since 02:48\. Gemini is doing its jobs\. People/
  );
  assert.match(
    partly([OPUS, SONNET], 'busy')[0].text,
    /^Claude Opus 5\.6 and Claude Sonnet 5\.6: .* doing their jobs\. .* back to them by itself\.$/
  );
});

test('switched off says who and when; ready and not set up say what is true, with no one named', () => {
  const pressed = (owner_email) => ({ is_on: false, at: `${YEAR}-12-22T03:20:00Z`, owner_email });
  const rest = 'switched it off on 22 Dec, 03:20. It stays off until you switch it on. Your model choices are kept.';
  const off = (email) => notes({ state: 'off', switch: pressed(email) });
  assert.equal(off('Owner@Example.test')[0].text, `You ${rest}`);
  assert.equal(off('partner@example.test')[0].text, `partner@example.test ${rest}`);
  assert.equal(off(ME)[1].text, 'Doing all 16 jobs while Claude is off. Paid through Google Cloud.');
  const never = { state: 'off', switch: { is_on: false, at: null, owner_email: null } };
  const all = 'Does all 16 jobs. Paid through Google Cloud.';
  assert.deepEqual(
    notes(never).map((note) => note.text),
    ['Not switched on yet. Gemini does every job until you switch it on.', all]
  );
  assert.deepEqual(
    notes({ ...never, set_up: false }).map((note) => note.text),
    ['Not set up on this server yet, so Gemini does every job.', all]
  );
  assert.equal(
    notes({ billed: false })[0].text,
    "Does 14 of the 16 jobs. Test set-up: its work here isn't billed. The costs show what it would cost."
  );
});

test('Gemini in trouble: nothing stands in for Claude, and Claude does the jobs it can', () => {
  const down = { state: 'not_answering', reason: 'busy', since: SINCE };
  assert.deepEqual(notes({}, down)[1], {
    text: 'Too busy since 02:48, so nothing stands in for Claude now. MST tries it again every minute.',
  });
  assert.deepEqual(notes({}, { ...down, state: 'warning', reason: 'credit' })[1], {
    text:
      "Google refuses MST's calls since 02:48, so nothing stands in for Claude now. " +
      'Check the billing of your Google Cloud account.',
    link: { label: 'Open Google billing', href: 'https://console.cloud.google.com/billing' },
  });
  // Two jobs start on Gemini, with Claude as their fallback.
  const two = (data) =>
    jobsIn(data)
      .filter((job) => ['parent_chat', 'homework_check'].includes(job.job))
      .forEach((job) => Object.assign(job, { main: G38, fallback: SONNET, for_now: SONNET }));
  assert.equal(
    notes({}, down, two)[1].text,
    'Too busy since 02:48. Claude is doing 2 of its jobs, and nothing stands in for Claude now. ' +
      'MST tries it again every minute.'
  );
  // Only the model that makes pictures: Claude's fallback still answers.
  const image = { id: 'gemini-3-pro-image', label: 'Gemini 3 Pro Image' };
  assert.equal(
    notes({}, { ...down, state: 'partly', models: [image] })[1].text,
    'Gemini 3 Pro Image: too busy since 02:48. MST tries it again every minute.'
  );
});

test('both down: each card says its own cause, and neither says that the other one helps', () => {
  const gemini = { state: 'down', reason: 'unreachable', since: `${YEAR}-12-22T03:19:00Z` };
  const [claude, other] = notes({ state: 'down', reason: 'credit', since: SINCE }, gemini);
  assert.equal(claude.text, 'No credit left since 02:48. Add credit, and MST goes back to Claude by itself.');
  assert.equal(other.text, 'No answer since 03:19. MST tries it again every minute.');
  assert.equal(
    notes({ state: 'down', reason: 'busy', since: SINCE }, gemini)[0].text,
    'Too busy since 02:48. MST tries it again every minute.'
  );
  const page = render(
    reply((data) => {
      Object.assign(data.claude, { state: 'down', reason: 'credit', since: SINCE });
      Object.assign(data.gemini, gemini);
    })
  );
  assert.match(text(card(page, 'claude')), /^Claude Down /);
  assert.match(text(card(page, 'gemini')), /^Gemini Down /);
});

test('the jobs: four groups, each job with its model, its fallback, its average cost and its last 30 days', () => {
  const page = render(reply());
  assert.deepEqual(
    [...page.matchAll(/<th colSpan="5" scope="rowgroup">([^<]+)</g)].map((m) => m[1]),
    ['Assessments', 'Quizzes', 'Chat and tools', 'Parents']
  );
  const fallback = 'Fallback: Gemini 3.8 Flash';
  assert.deepEqual(cells(page, "Mark students' work"), [
    "Mark students' work | What exam_marking is",
    `Claude Sonnet 5.6 | ${fallback}`,
    'Change',
    '$0.16 a script',
    '$6.96 | 44 scripts, fallback used 2 times',
  ]);
  assert.match(page, /href="\/owner\/ai\?job=exam_marking"/);
  assert.deepEqual(cells(page, 'Write in red on the pages').slice(1), [
    'Gemini 3 Pro Image | Only Gemini can make pictures | Fallback: none. Marked papers get no comments',
    '',
    '$0.13 a page',
    '$2.08 | 16 pages',
  ]);
  // Nothing done and nothing tried: no made-up number, and no link to an empty list.
  assert.deepEqual(cells(page, 'Check homework').slice(3), ['Not known yet', '$0 | None yet']);
  assert.doesNotMatch(page, /job=homework_check/);
  // Older work whose pieces weren't counted, and no try-out: "Not tried yet" beside 17 tasks would be untrue.
  const older = render(
    reply((data, job) => {
      const work = { cost_usd: 0.11, pieces: 0, tasks: 17, fallback_used: 0, pieces_since_change: null };
      Object.assign(job('homework_check').last_30_days, work);
    })
  );
  assert.deepEqual(cells(older, 'Check homework').slice(3), ['Not known yet', '$0.11 | in 17 tasks']);
  assert.doesNotMatch(text(older), /Not tried yet/, 'only the dialog says that, of a model');
  assert.deepEqual(cells(page, 'Make lesson materials').slice(3), ['$0.02 each', '$0.16 | 8 made']);
});

test("under a model: it often fails, it did worse when tried, or what it was before the owner's change", () => {
  const page = render(reply());
  assert.deepEqual(cells(page, 'Make quizzes').slice(1), [
    'Claude Haiku 5.5 | Fallback: Gemini 3.8 Flash | Was Claude Sonnet 5.6 until 22 Dec · Undo',
    'Change',
    'under $0.01 a quiz | when we tried it',
    '$0.36 | 19 quizzes, before the change',
  ]);
  assert.match(cells(page, 'Mark quiz answers')[1], /\| Failed 7 of the last 20 times$/);
  assert.match(cells(page, 'Read names and class lists')[1], /\| Weaker when we tried it: 26 of 30 right$/);
  const others = render(
    reply((data, job) => {
      job('answer_sheet').often_fails = { failed: 3, of: 3, ended: false };
      Object.assign(job('class_assistant'), {
        main: OLD,
        for_now: G38,
        often_fails: { failed: 1, of: 1, ended: true },
      });
      const until = `${YEAR}-12-21T16:40:00Z`;
      job('summaries').before = { main: SONNET, fallback: G37, until, owner_email: ME };
      // Marking doesn't offer the older model any more, so there's nothing to go back to.
      job('exam_marking').before = { main: OLD, fallback: G38, until, owner_email: ME };
    })
  );
  assert.match(cells(others, 'Write answer keys')[1], /\| Failed the last 3 times$/);
  assert.equal(
    cells(others, 'Chat with teachers')[1],
    'Claude Opus 4.8 | For now: Gemini 3.8 Flash | This model has ended'
  );
  assert.match(cells(others, 'Write summaries')[1], /\| Fallback was Gemini 3\.7 Flash until 21 Dec · Undo$/);
  assert.match(cells(others, "Mark students' work")[1], /\| Was Claude Opus 4\.8 until 21 Dec, no longer offered$/);
  assert.ok(!buttons(others).includes("Undo: Mark students' work"));
});

test('while Claude is away only the Model column changes: who does the job now, in place of the fallback', () => {
  const away = render(
    reply((data) => {
      Object.assign(data.claude, { state: 'not_answering', reason: 'busy', since: SINCE });
      coveredBy(data, G38);
    })
  );
  assert.deepEqual(cells(away, "Mark students' work").slice(1), [
    'Claude Sonnet 5.6 | For now: Gemini 3.8 Flash',
    'Change',
    '$0.16 a script',
    '$6.96 | 44 scripts, fallback used 2 times',
  ]);
  assert.equal((away.match(/data-away="true"/g) || []).length, 14);
  assert.match(text(card(away, 'claude')), /^Claude Not answering Switch off Too busy/);
  const partly = render(
    reply((data) => {
      Object.assign(data.claude, { state: 'partly', reason: 'busy', since: SINCE, models: [OPUS] });
      coveredBy(data, G38, (main) => main.id === OPUS.id);
    })
  );
  assert.match(text(card(partly, 'claude')), /^Claude Partly working /);
  assert.equal(cells(partly, 'Write answer keys')[1], 'Claude Opus 5.6 | For now: Gemini 3.8 Flash');
  assert.equal(cells(partly, "Mark students' work")[1], 'Claude Sonnet 5.6 | Fallback: Gemini 3.8 Flash');
});

test('a control that could only be refused is not there', () => {
  const off = { is_on: false, at: null, owner_email: null };
  const none = render(
    reply((data) => {
      Object.assign(data.claude, { state: 'off', set_up: false, switch: off });
      coveredBy(data, G37);
    })
  );
  assert.deepEqual(buttons(none), [], 'not set up: no switch, no Change and no Undo');
  assert.match(cells(none, 'Make quizzes')[1], /For now: Gemini 3\.7 Flash \| Was Claude Sonnet 5\.6 until 22 Dec$/);
  // Set up and never switched on: Switch on is the page's one filled button, and the models can be changed first.
  const ready = render(
    reply((data) => {
      Object.assign(data.claude, { state: 'off', switch: off });
      coveredBy(data, G37);
    })
  );
  assert.match(text(card(ready, 'claude')), /^Claude Off Switch on Not switched on yet\./);
  assert.equal((ready.match(/<button[^>]*MuiButton-contained/g) || []).length, 1);
  assert.equal(buttons(ready).filter((name) => name.startsWith('Change model: ')).length, 14);
  // A job that Claude can't do yet has no other model to choose.
  const yet = render(
    reply((data, job) => Object.assign(job('homework_check'), { main: G38, fallback: null, choices: [] }))
  );
  assert.equal(cells(yet, 'Check homework')[1], "Gemini 3.8 Flash | Claude can't do this job yet");
  assert.equal(cells(yet, 'Check homework')[2], '');
});

test('signed out while Claude is on: its card has the way to sign in, and the switch keeps its place', () => {
  const out = (change) => (data) =>
    Object.assign(data.claude, { state: 'warning', reason: 'signed_out', since: SINCE }, change);
  const page = render(reply(out()));
  assert.match(
    text(card(page, 'claude')),
    /^Claude Warning Switch off Not signed in since .* by itself\. How to sign in$/
  );
  assert.equal((page.match(/<button[^>]*MuiButton-contained/g) || []).length, 1, "the page's one filled button");
  assert.match(text(card(render(reply(out({ reason: 'key' }))), 'claude')), /by itself\. Give a new key$/);
  // Without a command there are no steps to open.
  assert.match(text(card(render(reply(out({ reason: 'key', sign_in: null }))), 'claude')), /by itself\.$/);
});

test('no two buttons sound the same to a screen reader', () => {
  const names = buttons(render(reply()));
  assert.equal(names.length, 16, '14 jobs, one Undo and the switch');
  assert.equal(new Set(names).size, 16);
  assert.ok(names.includes("Change model: Mark students' work"));
  assert.ok(names.includes('Undo: Make quizzes'));
  assert.equal(names[0], 'Switch off Claude');
});

test('it ends with the work that belongs to no job, and a total that reads as on AI use', () => {
  const total = (markup) => text(between(markup, '<tfoot>', '</tfoot>'));
  assert.equal(total(render(reply())), 'Total $15.91');
  const page = render(
    reply((data, job) => {
      data.own_checks = { cost_usd: 0.02 };
      data.older_records = { cost_usd: 1.37 };
      data.total = { cost_usd: 1017.3, billed_usd: 5.77 };
      // Records from before pieces were counted: the tasks say how much it was.
      Object.assign(job('exam_marking').last_30_days, { pieces: null, fallback_used: 1 });
      Object.assign(job('answer_sheet').last_30_days, { pieces: 1 });
      Object.assign(job('summaries').last_30_days, { cost_usd: null });
      job('summaries').average.cost_usd = null;
    })
  );
  assert.equal(
    total(page).replace(/\s+/g, ' '),
    "MST's own checksTiny questions that test each AI $0.02 Older recordsFrom before jobs were recorded $1.37 " +
      `Total ${cost(1017.3)}$5.77 of it billed`
  );
  assert.equal(cells(page, "Mark students' work")[4], '$6.96 | in 4 tasks, fallback used 1 time');
  assert.equal(cells(page, 'Write answer keys')[4], '$0.65 | 1 paper');
  assert.deepEqual(cells(page, 'Write summaries').slice(3), ['Not known', 'Not known | 22 summaries']);
});

test("money keeps its second decimal, and a cost that nobody knows isn't $0", () => {
  assert.deepEqual([0.6, 0.9996, 0.0075, 0.123456, 0, 0.00001, 15.914, 1234.5].map(cost), [
    '$0.60',
    '$1.00',
    '$0.0075',
    '$0.123',
    '$0',
    '< $0.0001',
    '$15.91',
    '$1,235',
  ]);
  assert.deepEqual([null, 0, 0.004, 0.01, 0.6, 1234.5].map(dollars), [
    'Not known',
    '$0',
    'under $0.01',
    '$0.01',
    '$0.60',
    '$1,234.50',
  ]);
});

test('it loads, it can fail to load, and a later failure keeps what it had', () => {
  assert.match(render(null), /aria-label="Loading"/);
  const fail = (client) => {
    const query = client.getQueryCache().build(client, { queryKey: KEY });
    query.setState({ status: 'error', error: new Error('no reply'), fetchStatus: 'idle' });
  };
  assert.match(text(render(null, fail)), /Couldn't load this page\. Check the connection, then try again\. Try again$/);
  assert.match(text(render(reply(), fail)), /Total \$15\.91$/);
});

test('the words are the panel\'s: straight apostrophes, and never "sorry"', () => {
  const page = text(render(reply()));
  assert.doesNotMatch(page, /[’‘]|sorry|please/i);
  assert.ok(HAIKU.label && page.includes(HAIKU.label));
});
