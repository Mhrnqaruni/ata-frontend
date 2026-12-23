// The dialogs of AI models, opened from the page as the owner does (Phase 1.70, design.md §3.4–§3.6, §5.4, §5.5): what
// "Change model" offers, warns about, says and sends, a refusal, Undo, the link that opens it, and Claude's switch.
// Area: owner
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import { COMMAND, G37, G38, HAIKU, OLD, OPUS, reply, SONNET, YEAR } from './aiModelsReply.mjs';

const require = createRequire(import.meta.url);
const React = require('react');
const { act, create } = require('react-test-renderer');
globalThis.IS_REACT_ACT_ENVIRONMENT = true;

// MUI as plain elements, so a test reads and uses their props.
const MUI =
  'Alert Button Chip Dialog DialogActions DialogContent DialogTitle MenuItem Radio RadioGroup Select Skeleton TextField Tooltip';
const packages = {
  react: React,
  'react/jsx-runtime': require('react/jsx-runtime'),
  '@mui/material': Object.fromEntries(MUI.split(' ').map((name) => [name, name])),
};
// The owner API answers a read with `server.reply`, a write from its body, or with the refusal in `server.refuse`, with
// `server.code` when it came from the server; it waits for `server.hold`. `said` is what the page's messages said.
const standIns = {
  ownerApi: `
    export const server = { reply: null, refuse: '', code: '', hold: null, asked: [] };
    const model = (id) => server.reply.models.find((each) => each.id === id);
    export const ownerGet = async (path) => { server.asked.push(['GET', path]); return server.reply; };
    export const ownerSend = async (method, path, body) => {
      server.asked.push([method, path, body]);
      await server.hold;
      const response = server.code ? { data: { code: server.code } } : undefined;
      if (server.refuse) throw Object.assign(new Error(server.refuse), { response });
      return { main: model(body.main), fallback: model(body.fallback) };
    };
    export const ownerError = (error) => error.message;`,
  useSnackbar:
    'export const said = [];' + ' export const useSnackbar = () => ({ showSnackbar: (...words) => said.push(words) });',
  PageHeader: "export default 'PageHeader';",
  css: '',
};
const bundle = await build({
  stdin: {
    contents: `export { default as AiModelsPage } from './src/areas/owner/pages/AiModelsPage';
export { default as ReasonDialog } from './src/areas/owner/billing/ReasonDialog';
export { server } from './src/areas/owner/ownerApi';
export { said } from './src/hooks/useSnackbar';
export { MemoryRouter } from 'react-router-dom';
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
  plugins: [
    {
      name: 'stand-ins',
      setup(b) {
        b.onResolve({ filter: /^@mui\/icons-material\// }, ({ path }) => ({ path, namespace: 'icon' }));
        b.onLoad({ filter: /.*/, namespace: 'icon' }, () => ({ contents: "export default 'svg';" }));
        b.onResolve({ filter: /(^|\/)(ownerApi|useSnackbar|PageHeader)$|\.css$/ }, ({ path }) => ({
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
const { AiModelsPage, ReasonDialog, server, said, MemoryRouter, QueryClient, QueryClientProvider } = page.exports;
// Only now: React Query, loaded without a window, sets no timers that would keep the test alive.
globalThis.window = { addEventListener() {}, removeEventListener() {} };
globalThis.document = { title: '' };

const h = React.createElement;
const run = (work) => act(async () => work());
const settle = () => run(() => new Promise((done) => setTimeout(done, 5)));
const all = (view, match) => view.root.findAll((node) => typeof node.type === 'string' && match(node));
const byType = (view, type) => all(view, (node) => node.type === type);
const named = (view, name) => all(view, (node) => node.props['aria-label'] === name)[0];
const words = (node) => (typeof node === 'string' ? node : node.children.map(words).join(''));

// The page at this address, then the dialog that the button with this name opens. `change` sets the state (aiModelsReply).
async function open(name, change, address = '/owner/ai-models') {
  Object.assign(server, { reply: reply(change), refuse: '', code: '', hold: null, asked: [] });
  said.length = 0;
  let view;
  const router = h(MemoryRouter, { initialEntries: [address] }, h(AiModelsPage));
  await run(() => {
    view = create(h(QueryClientProvider, { client: new QueryClient() }, router));
  });
  await settle();
  if (name) await run(() => named(view, name).props.onClick());
  return view;
}
const title = (view) => byType(view, 'DialogTitle').map(words)[0];
const button = (view) => all(view, (node) => node.props['data-mst'] === 'owner-reason-submit')[0];
const verb = (view) => [words(button(view)), !button(view).props.disabled];
const radios = (view) => byType(view, 'Radio').map((node) => node.props.inputProps['aria-label']);
const picked = (view) => byType(view, 'RadioGroup')[0].props.value;
const pick = (view, id) => run(() => byType(view, 'RadioGroup')[0].props.onChange({ target: { value: id } }));
const choose = (list, id) => run(() => list.props.onChange({ target: { value: id } }));
const options = (list) => byType({ root: list }, 'MenuItem').map((item) => item.children.map(words));
const type = (view, value) => run(() => byType(view, 'TextField')[0].props.onChange({ target: { value } }));
// Presses the main button; it doesn't wait for a server that is held.
async function send(view) {
  await run(() => {
    byType(view, 'Dialog')[0].props.PaperProps.onSubmit({ preventDefault() {} });
  });
  await settle();
}
const writes = () => server.asked.filter(([method]) => method !== 'GET');
const reads = () => server.asked.filter(([method]) => method === 'GET').length;
// The box of what will change: is it amber, and its lines.
const box = (view) => {
  const [node] = all(view, (each) => each.props['data-mst'] === 'what-changes');
  return node ? [node.props['data-tone'], ...byType({ root: node }, 'p').map(words)] : null;
};
const basis = (view) => all(view, (node) => node.props.className === 'owner-model-basis').map(words);
const LAST = "Only new work uses it. What's done, or being done now, stays as it is. You can undo it.";
const UNTRIED = "We haven't tried it on this job, so we don't know how right it is.";
const MARKING = "Change model: Mark students' work";
const ANSWERS = 'Change model: Mark quiz answers';

test('it opens on what the job uses now, with what each model showed, and nothing to press yet', async () => {
  const view = await open(MARKING);
  assert.equal(title(view), MARKING);
  const from = 'How each model did on the same 9 made-up scripts (57 answers) on 22 Dec';
  assert.deepEqual(basis(view), [`${from}. The costs are for work like yours:`]);
  assert.deepEqual(
    byType(view, 'th')
      .map(words)
      .filter((head) => /right|one|month|Main/.test(head)),
    ['Main model', 'Marked right', 'Cost of one', 'Time for one', 'A month']
  );
  assert.equal(picked(view), SONNET.id);
  // A radio says its whole row, because a table's cells aren't read with it.
  assert.deepEqual(radios(view), [
    'Claude Opus 5.6. Marked right 57 of 57. Cost of one $0.32. Time for one 20 s. A month about $14.',
    'Claude Sonnet 5.6, in use, recommended. Marked right 57 of 57. Cost of one $0.16. Time for one 16 s. A month about $7.',
    'Claude Haiku 5.5. Marked right 50 of 57, weaker. Cost of one $0.02. Time for one 42 s. A month under $1.',
    'Gemini 3.8 Flash. Marked right 57 of 57. Cost of one $0.12. Time for one 1 min 40 s. A month about $5.',
  ]);
  // Marking offers no other model and says why; with one possible fallback there's nothing to choose either.
  const note = all(view, (node) => node.props.className === 'owner-pick-note').map(words);
  assert.deepEqual(note, [server.reply.groups[0].jobs[2].choices_note]);
  assert.equal(byType(view, 'Select').length, 0);
  assert.deepEqual(byType(view, 'strong').map(words), ['Gemini 3.8 Flash']);
  await type(view, 'A reason that is long enough');
  assert.deepEqual([box(view), ...verb(view)], [null, 'Change model', false]);
});

test('a model as good as now: what changes in a month, a reason, "Checking…", then the message and fresh numbers', async () => {
  const view = await open(MARKING);
  await pick(view, OPUS.id);
  assert.deepEqual(box(view), [undefined, 'Claude Sonnet 5.6 → Claude Opus 5.6: about $7 more a month', LAST]);
  assert.deepEqual(verb(view), ['Use Claude Opus 5.6', false], 'a reason first');
  await type(view, '  Trying the strongest model ');
  assert.deepEqual(verb(view), ['Use Claude Opus 5.6', true]);

  let release;
  server.hold = new Promise((done) => (release = done));
  await send(view);
  assert.deepEqual(verb(view), ['Checking…', false]);
  assert.equal(byType(view, 'Dialog')[0].props.onClose, undefined, "it can't be closed while the model is asked");
  await send(view);
  await run(release);
  await settle();
  const body = { main: OPUS.id, fallback: G38.id, reason: 'Trying the strongest model', version: 0 };
  assert.deepEqual(writes(), [['PUT', '/ai-models/exam_marking', body]], 'sent once');
  assert.deepEqual(said, [["“Mark students' work” now uses Claude Opus 5.6.", 'success']]);
  assert.equal(title(view), undefined);
  assert.equal(reads(), 2, 'the page is read again');
});

test('a weaker model warns with its numbers, and the button says "anyway"', async () => {
  const view = await open(MARKING);
  const rows = all(view, (node) => node.props.className === 'owner-pick-row');
  await run(() => rows[2].props.onClick()); // the row itself, not its radio
  assert.equal(picked(view), HAIKU.id);
  assert.deepEqual(box(view), [
    'warn',
    'Weaker when we tried it: 50 of 57 answers right, against 57 now.',
    'Claude Sonnet 5.6 → Claude Haiku 5.5: about $6 less a month',
    LAST,
  ]);
  assert.equal(verb(view)[0], 'Use Claude Haiku 5.5 anyway');
});

test("Gemini as the main model makes a Claude model the fallback, and the owner's own choice stays", async () => {
  const view = await open(MARKING);
  await pick(view, G38.id);
  const [fallback] = byType(view, 'Select');
  assert.equal(fallback.props.value, SONNET.id);
  assert.deepEqual(options(fallback), [['Claude Opus 5.6'], ['Claude Sonnet 5.6'], ['Claude Haiku 5.5']]);
  assert.deepEqual(box(view).slice(1, 3), [
    'Claude Sonnet 5.6 → Gemini 3.8 Flash: about $2 less a month',
    'Fallback: Gemini 3.8 Flash → Claude Sonnet 5.6',
  ]);
  await choose(fallback, OPUS.id);
  await type(view, 'Claude is busy today');
  await send(view);
  assert.deepEqual(writes()[0][2], { main: G38.id, fallback: OPUS.id, reason: 'Claude is busy today', version: 0 });
  // Back to a Claude model: the fallback is Gemini again, never one of the same company.
  const again = await open(MARKING);
  await pick(again, G38.id);
  await pick(again, SONNET.id);
  assert.equal(box(again), null);
});

test('only the fallback: the box, the button and the message name the fallback', async () => {
  const view = await open(ANSWERS);
  const [, fallback] = byType(view, 'Select');
  assert.deepEqual(options(fallback), [
    ['Gemini 3.8 Flash', 'Its price doubles on 1 Jan 2027'],
    ['Gemini 3.7 Flash', 'Google ends it on 28 Jan 2027'],
  ]);
  await choose(fallback, G37.id);
  assert.deepEqual(box(view), [
    'warn',
    `${UNTRIED} Google ends it on 28 Jan 2027.`,
    'Fallback: Gemini 3.8 Flash → Gemini 3.7 Flash',
    LAST,
  ]);
  await type(view, 'The older one is quicker');
  assert.deepEqual(verb(view), ['Change fallback anyway', true]);
  await send(view);
  assert.equal(writes()[0][2].main, HAIKU.id);
  assert.deepEqual(said, [['“Mark quiz answers” now has Gemini 3.7 Flash as its fallback.', 'success']]);
});

test('"Another model" is nothing yet until one is chosen in its list; an untried one says so', async () => {
  const view = await open(ANSWERS);
  assert.equal(radios(view).at(-1), 'Another model');
  await pick(view, 'other');
  await type(view, 'Trying an older model');
  assert.deepEqual([picked(view), box(view), ...verb(view)], ['other', null, 'Change model', false]);
  const [others] = byType(view, 'Select');
  assert.deepEqual([others.props.value, others.props.renderValue('')], ['', 'Another model']);
  assert.deepEqual(options(others), [
    ['Claude Opus 4.8', 'Older, and costs a quarter more than Opus 5.6'],
    ['Gemini 3.7 Flash', 'Google ends it on 28 Jan 2027'],
  ]);
  await choose(others, OLD.id);
  assert.deepEqual([picked(view), radios(view).at(-1)], ['other', 'Claude Opus 4.8. Not tried yet.']);
  assert.deepEqual(box(view), [
    'warn',
    `${UNTRIED} Older, and costs a quarter more than Opus 5.6.`,
    'Claude Haiku 5.5 → Claude Opus 4.8',
    LAST,
  ]);
  assert.deepEqual(verb(view), ['Use Claude Opus 4.8 anyway', true]);
});

test('why a change may be needed stands on top: the model often fails, or it has ended', async () => {
  const intro = (view) => all(view, (node) => node.props.className === 'owner-model-warn').map(words)[0];
  assert.equal(
    intro(await open(ANSWERS)),
    'Claude Haiku 5.5 gave no usable answer 7 of the last 20 times, so Gemini 3.8 Flash did that work.'
  );
  const ended = await open('Change model: Chat with teachers', (data, job) =>
    Object.assign(job('class_assistant'), {
      main: OLD,
      choices: job('class_assistant').choices.filter((id) => id !== OLD.id),
      often_fails: { failed: 1, of: 1, ended: true },
    })
  );
  assert.equal(intro(ended), 'Claude Opus 4.8 has ended, so Gemini 3.8 Flash does this job.');
  assert.deepEqual([picked(ended), box(ended)], ['', null], "it isn't offered, so nothing is picked");
  await pick(ended, SONNET.id);
  assert.equal(box(ended)[2], 'Claude Opus 4.8 → Claude Sonnet 5.6');
});

test('Undo: the pair from before is picked and the reason is written; one press sends it', async () => {
  const view = await open('Undo: Make quizzes');
  assert.equal(title(view), 'Change model: Make quizzes');
  assert.equal(picked(view), SONNET.id);
  assert.deepEqual(box(view), [undefined, 'Claude Haiku 5.5 → Claude Sonnet 5.6: under $1 more a month', LAST]);
  assert.deepEqual(verb(view), ['Use Claude Sonnet 5.6', true]);
  await send(view);
  assert.deepEqual(writes(), [
    [
      'PUT',
      '/ai-models/quiz_making',
      { main: SONNET.id, fallback: G38.id, reason: 'Undo the last change', version: 7 },
    ],
  ]);
  // A change of only the fallback is undone the same way.
  const fallback = await open('Undo: Mark quiz answers', (data, job) => {
    const until = `${YEAR}-12-21T16:40:00Z`;
    job('quiz_marking').before = { main: HAIKU, fallback: G37, until, owner_email: 'owner@example.test' };
  });
  assert.equal(box(fallback)[2], 'Fallback: Gemini 3.8 Flash → Gemini 3.7 Flash');
});

test('a refusal is said inside, keeps what was picked and typed, and reads the page again', async () => {
  const view = await open('Undo: Make quizzes');
  server.refuse = 'Someone changed this job a moment ago. Close this and look again.';
  server.reply = reply((data, job) => Object.assign(job('quiz_making'), { main: OPUS, version: 8 }));
  await send(view);
  assert.deepEqual(byType(view, 'Alert').map(words), [server.refuse]);
  assert.deepEqual([picked(view), byType(view, 'TextField')[0].props.value], [SONNET.id, 'Undo the last change']);
  assert.equal(reads(), 2);
  // The dialog still compares with what the owner saw, so it can't write over the other change unseen.
  assert.equal(box(view)[1], 'Claude Haiku 5.5 → Claude Sonnet 5.6: under $1 more a month');
  await send(view);
  assert.equal(writes()[1][2].version, 7);
  assert.deepEqual([said, title(view)], [[], 'Change model: Make quizzes']);
  await run(() => byType(view, 'Dialog')[0].props.onClose());
  assert.equal(title(view), undefined);
  assert.equal(words(named(view, 'Change model: Make quizzes').parent.parent).includes('Claude Opus 5.6'), true);
});

test("a job that wasn't tried has no numbers, and a price that nobody knows is not $0", async () => {
  const untried = await open('Change model: Chat with teachers');
  assert.deepEqual(basis(untried), ["We haven't tried the models on this job yet. " + CAPTION]);
  assert.equal(radios(untried)[0], 'Claude Opus 5.6. Not tried yet.');
  const unpriced = await open(MARKING, (data, job) => {
    const tried = job('exam_marking').try_out;
    Object.assign(tried.results[0], { cost_usd: null, month_usd: null });
    tried.own_size = false; // there is no real work to go by yet
  });
  assert.deepEqual(basis(unpriced), ['How each model did on the same 9 made-up scripts (57 answers) on 22 Dec:']);
  assert.match(radios(unpriced)[0], /Cost of one Not known\. .* A month Not known\.$/);
  await pick(unpriced, OPUS.id);
  assert.equal(box(unpriced)[1], 'Claude Sonnet 5.6 → Claude Opus 5.6');
});

test('"A month" needs no count of the work, so it is there from the first day; without work it is "—"', async () => {
  const first = await open(MARKING, (data, job) => {
    job('exam_marking').last_30_days.pieces = null; // some of it is from before pieces were counted
  });
  assert.match(radios(first)[0], / A month about \$14\.$/);
  await pick(first, OPUS.id);
  assert.equal(box(first)[1], 'Claude Sonnet 5.6 → Claude Opus 5.6: about $7 more a month');
  const none = await open(MARKING, (data, job) => {
    for (const each of job('exam_marking').try_out.results) each.month_usd = null;
  });
  assert.match(radios(none)[0], / A month —\.$/);
  await pick(none, OPUS.id);
  assert.equal(box(none)[1], 'Claude Sonnet 5.6 → Claude Opus 5.6');
});
const CAPTION =
  "Of Claude's three main models, Opus is the strongest and costs the most. Haiku costs the least. Sonnet is in between.";

test("a link can open a job's dialog, once, and only where the owner can change the model", async () => {
  const view = await open('', undefined, '/owner/ai-models?change=quiz_marking');
  assert.equal(title(view), ANSWERS);
  await run(() => byType(view, 'Dialog')[0].props.onClose());
  await settle();
  assert.equal(title(view), undefined);
  assert.equal(title(await open('', undefined, '/owner/ai-models?change=dictation')), undefined);
  const notSetUp = (data) => Object.assign(data.claude, { set_up: false, state: 'off' });
  assert.equal(title(await open('', notSetUp, '/owner/ai-models?change=quiz_marking')), undefined);
});

test('switching Claude off and on: what happens to the work, a reason, and the message', async () => {
  const off = await open('Switch off Claude');
  assert.equal(title(off), 'Switch off Claude?');
  assert.deepEqual(basis(off), [
    'Gemini takes over every job at once, even work that has started. People still get their results, but some take longer.',
    'Claude stays off until you switch it on again. Your model choices are kept.',
  ]);
  assert.deepEqual(verb(off), ['Switch off Claude', false]);
  await type(off, 'Checking the bill first');
  await send(off);
  assert.deepEqual(writes(), [['PUT', '/ai-models/claude', { is_on: false, reason: 'Checking the bill first' }]]);
  assert.deepEqual(said, [['Claude is off. Gemini does every job.', 'success']]);

  // On again: the server asks Claude a tiny question before it says yes.
  const since = { is_on: false, at: `${YEAR}-12-22T03:05:00Z`, owner_email: 'owner@example.test' };
  const isOff = (data, press = since) => Object.assign(data.claude, { state: 'off', switch: press });
  const on = await open('Switch on Claude', (data) => isOff(data));
  assert.equal(title(on), 'Switch on Claude?');
  const newWork =
    'MST first checks that Claude is signed in and answers. New work then uses the models on this page. Work that has already started may finish with Gemini.';
  assert.deepEqual(basis(on), [newWork, 'You can switch it off again at any time.']);
  await type(on, 'Everything is ready');
  let release;
  server.hold = new Promise((done) => (release = done));
  await send(on);
  assert.deepEqual(verb(on), ['Checking…', false]);
  await run(release);
  await settle();
  assert.deepEqual(writes()[0][2], { is_on: true, reason: 'Everything is ready' });
  assert.deepEqual(said, [['Claude is on.', 'success']]);

  // The very first time, Gemini changes too: until now its 3.7 Flash did Claude's jobs.
  const never = { is_on: false, at: null, owner_email: null };
  const first = await open('Switch on Claude', (data, job) => {
    isOff(data, never);
    job('exam_marking').for_now = G37;
  });
  assert.deepEqual(basis(first), [
    newWork,
    "Gemini changes too, from 3.7 Flash to 3.8 Flash. It's slower, but Google ends 3.7 on 28 January.",
    'You can switch Claude off again at any time. Gemini stays on 3.8 Flash.',
  ]);
});

test('with Gemini down, switching off says that all AI work would stop, and never that Gemini takes over', async () => {
  const stops = (view) => all(view, (node) => node.props.className === 'owner-model-warn').map(words);
  const down = (data) =>
    Object.assign(data.gemini, { state: 'not_answering', reason: 'busy', since: data.claude.switch.at });
  const view = await open('Switch off Claude', down);
  assert.deepEqual(stops(view), ["Gemini isn't answering now, so all AI work would stop."]);
  assert.deepEqual(basis(view), [
    'Files and answers are kept, so people can try again when Gemini is back.',
    'Claude stays off until you switch it on again. Your model choices are kept.',
  ]);
  assert.equal(verb(view)[0], 'Switch off Claude anyway');
  await type(view, 'Claude marks badly today');
  await send(view);
  assert.deepEqual(said, [['Claude is off. AI work starts again when Gemini answers.', 'success']]);
  const partly = (data) =>
    Object.assign(data.gemini, { state: 'partly', reason: 'busy', since: data.claude.switch.at });
  assert.deepEqual(stops(await open('Switch off Claude', partly)), []);
});

const NOT_SIGNED_IN = { refuse: "Claude isn't signed in, so it stays off.", code: 'CLAUDE_NOT_SIGNED_IN' };
const REFUSES = { refuse: "Claude refuses MST's key, so it stays off.", code: 'CLAUDE_REFUSES_ACCOUNT' };
const NO_CREDIT = { refuse: "Claude's account has no credit left, so it stays off.", code: 'AI_DID_NOT_ANSWER' };
const ANSWERS_NOW = { refuse: '', code: '' };
const claudeOff = (data) =>
  Object.assign(data.claude, { state: 'off', switch: { is_on: false, at: null, owner_email: null } });
const signedOut = (data) =>
  Object.assign(data.claude, { state: 'warning', reason: 'signed_out', since: data.claude.switch.at });
const classed = (view, name) => all(view, (node) => node.props.className === name).map(words);
const amber = (view) => [...classed(view, 'owner-model-warn'), ...classed(view, 'owner-box-result')];
const still = (view) => classed(view, 'owner-sign-in-still')[0];
const press = async (view, label) => {
  await run(() => {
    byType(view, 'Button')
      .find((node) => words(node) === label)
      .props.onClick();
  });
  await settle();
};

test('Switch on without a sign-in: the steps with the command, and "Check again" until Claude answers', async () => {
  const copied = [];
  const clipboard = { writeText: async (text) => copied.push(text) };
  Object.defineProperty(globalThis, 'navigator', { value: { clipboard }, configurable: true });
  const view = await open('Switch on Claude', claudeOff);
  await type(view, 'Our account is ready');
  Object.assign(server, NOT_SIGNED_IN);
  await send(view);
  assert.equal(title(view), 'Sign in to Claude with an API key');
  assert.deepEqual(amber(view), ["Claude isn't signed in, so it stays off.", 'Gemini still does every job.']);
  const steps = byType(view, 'li').map(words);
  assert.deepEqual(
    steps,
    [
      `On your own computer, open PowerShell, paste this command and press Enter:${COMMAND}CopyDon't do this inside the Claude app, where your key could be seen.`,
      'When PowerShell asks for the API key, make one at platform.claude.com, under API keys (your account there needs some credit). Copy it, paste it into PowerShell with a right-click, and press Enter.',
      'When PowerShell says “Saved”, press “Check again” here. If Claude answers, that switches it on.',
    ],
    'the two marks for bold words are never shown'
  );
  assert.deepEqual(byType(view, 'TextField'), [], 'no place on the page for the key');
  await press(view, 'Copy');
  assert.deepEqual(copied, [COMMAND], 'the command and nothing else');
  assert.ok(byType(view, 'Button').some((node) => words(node) === 'Copied'));

  assert.equal(still(view), '');
  await press(view, 'Check again');
  assert.match(still(view), /^Still not signed in at \d\d:\d\d\. Finish the steps in PowerShell first\.$/);
  // They gave a key, and Claude refuses it: the title and the box say so, and the steps stay the same.
  Object.assign(server, REFUSES);
  await press(view, 'Check again');
  assert.equal(title(view), 'Give Claude a new key');
  assert.deepEqual(
    [...amber(view), still(view)],
    ['Claude refuses this key, so it stays off.', 'Gemini still does every job.', '']
  );
  const same = (step) => step.replace(/Copied|Copy/, '');
  assert.deepEqual(byType(view, 'li').map(words).map(same), steps.map(same));
  await press(view, 'Check again');
  assert.match(still(view), /^Claude still refuses the key at \d\d:\d\d\.$/);
  // They have taken the key away meanwhile.
  Object.assign(server, NOT_SIGNED_IN);
  await press(view, 'Check again');
  assert.deepEqual([title(view), still(view)], ['Sign in to Claude with an API key', '']);
  // Something else is wrong now: the question again, with the reason as it was typed and what the server said.
  Object.assign(server, NO_CREDIT);
  await press(view, 'Check again');
  assert.equal(title(view), 'Switch on Claude?');
  assert.deepEqual(byType(view, 'Alert').map(words), [NO_CREDIT.refuse]);
  assert.equal(byType(view, 'TextField')[0].props.value, 'Our account is ready');
  // Signed out once more, and then Claude answers.
  Object.assign(server, NOT_SIGNED_IN);
  await send(view);
  Object.assign(server, ANSWERS_NOW);
  await press(view, 'Check again');
  assert.deepEqual(said, [['Claude is on.', 'success']]);
  assert.equal(title(view), undefined);
  assert.equal(writes().length, 8);
  for (const [, , body] of writes()) assert.deepEqual(body, { is_on: true, reason: 'Our account is ready' });
});

test("the sign-in ended while Claude was on: the card's steps, and a check that changes nothing", async () => {
  const how = async (view, label = 'How to sign in') => {
    await press(view, label);
    return view;
  };
  const view = await how(await open('', signedOut));
  assert.equal(title(view), 'Sign in to Claude with an API key');
  assert.deepEqual(amber(view), ["Claude isn't signed in any more.", 'Gemini is doing its jobs, and no work is lost.']);
  assert.equal(
    words(byType(view, 'li')[2]),
    'When PowerShell says “Saved”, press “Check again” here. If Claude answers, MST goes back to it.'
  );
  let release;
  server.hold = new Promise((done) => (release = done));
  await press(view, 'Check again');
  const [check] = all(view, (node) => node.props['data-mst'] === 'owner-sign-in-check');
  assert.deepEqual([words(check), check.props.disabled], ['Checking…', true]);
  assert.equal(byType(view, 'Dialog')[0].props.onClose, undefined, "it can't be closed while Claude is asked");
  await run(release);
  await settle();
  assert.deepEqual(
    writes(),
    [['PUT', '/ai-models/claude', { is_on: true, reason: 'Signed in again' }]],
    'the server wants a reason, and records it only when somebody has switched Claude off meanwhile'
  );
  assert.deepEqual(said, [['Claude is working again.', 'success']]);
  assert.equal(title(view), undefined);

  // Signed in again, but without credit: it closes, and the card says it, because the page is read again.
  const poor = await how(await open('', signedOut));
  Object.assign(server, NO_CREDIT);
  server.reply = reply((data) => Object.assign(signedOut(data), { reason: 'credit' }));
  await press(poor, 'Check again');
  assert.equal(title(poor), undefined);
  assert.match(classed(poor, 'owner-ai-note')[0], /^No credit left since /);
  assert.deepEqual(said, []);

  // MST itself can't be reached: the steps stay, and nothing is claimed about the sign-in.
  const offline = await how(await open('', signedOut));
  Object.assign(server, { refuse: 'Network Error', code: '' });
  await press(offline, 'Check again');
  assert.equal(still(offline), "Couldn't check. Look at your connection, then try again.");

  // Gemini is down too, so nothing is said about what it does meanwhile.
  const alone = await how(
    await open('', (data) => {
      signedOut(data);
      Object.assign(data.gemini, { state: 'down', reason: 'busy', since: data.claude.switch.at });
    })
  );
  assert.deepEqual(amber(alone), ["Claude isn't signed in any more."]);

  // Claude refuses the key that it had taken before.
  const refused = await how(
    await open('', (data) => Object.assign(signedOut(data), { reason: 'key' })),
    'Give a new key'
  );
  assert.equal(title(refused), 'Give Claude a new key');
  assert.deepEqual(amber(refused), ["Claude refuses MST's key.", 'Gemini is doing its jobs, and no work is lost.']);
});

test('a server without a command for it says the refusal in the dialog, as every other one', async () => {
  const view = await open('Switch on Claude', (data) => {
    claudeOff(data);
    data.claude.sign_in = null;
  });
  await type(view, 'Our account is ready');
  Object.assign(server, REFUSES);
  await send(view);
  assert.equal(title(view), 'Switch on Claude?');
  assert.deepEqual(byType(view, 'Alert').map(words), [REFUSES.refuse]);
});

test("the panel's other dialogs stay as they were: their width, three rows and Saving…", async () => {
  let view;
  const never = () => new Promise(() => {});
  await run(() => {
    view = create(h(ReasonDialog, { title: 'Pause AI?', verb: 'Pause AI', onSubmit: never, onClose() {} }));
  });
  const [dialog] = byType(view, 'Dialog');
  const { className, style } = dialog.props.PaperProps;
  assert.deepEqual([dialog.props.maxWidth, className, style], ['sm', undefined, undefined]);
  assert.equal(byType(view, 'TextField')[0].props.minRows, 3);
  await type(view, 'A reason');
  await send(view);
  assert.deepEqual(verb(view), ['Saving…', false]);
});
