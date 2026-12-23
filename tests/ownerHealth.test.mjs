// System health's words (Phase 1.69, SOT-2, design.md §3.2, §4, §5): the header's line and the banner, the problem and
// part rows, Waiting work, Limits and the history, from replies shaped as GET /api/owner/health's (S2.1).
// Area: owner
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  banner,
  connectionShares,
  emailed,
  historyEmpty,
  isInfo,
  lasted,
  limitRows,
  noProblems,
  pageProblems,
  partRows,
  problemRow,
  span,
  staleLine,
  subtitle,
  waitRows,
} from '../src/areas/owner/pages/healthWords.js';

const year = new Date().getUTCFullYear();
// A span keeps each number with its unit: its spaces are no-break spaces (S2.2's page check, finding 2).
const nb = (words) => words.replaceAll(' ', '\u00a0');
const at = (clock, day = 21) => `${year}-12-${day}T${clock}:00Z`;
const NOW = Date.parse(at('09:20'));
const part = (name, state, extra = {}) => ({
  part: name,
  state,
  since: at('07:31'),
  detail: '',
  checked_at: at('09:19'),
  age_s: 60,
  current: true,
  ...extra,
});
const value = (amount, extra = {}) => ({ value: amount, checked_at: at('09:19'), age_s: 60, current: true, ...extra });
const fresh = (extra = {}) => ({
  checked_at: at('09:19'),
  age_s: 40,
  stale: false,
  never_run: false,
  problems: [],
  parts: [part('App server', 'ok', { detail: 'Up since 18 Oct' }), part('Health checker', 'ok')],
  waits: {},
  limits: {},
  ping: { at: at('09:19'), result: 'success', reached: true, age_s: 40 },
  incidents: [],
  ...extra,
});
const stale = (extra = {}) => fresh({ checked_at: at('09:08'), age_s: 720, stale: true, ...extra });
const NEVER = { checked_at: null, age_s: null, stale: true, never_run: true, problems: [], parts: [], waits: {} };
const stopped = {
  kind: 'stopped',
  part: 'Background helper',
  line: 'The background helper has stopped',
  effect: 'Last sign of life 08:13. Live quizzes can’t move on.',
  todo: 'Restart it, then check its log.',
  since: at('08:13', 17),
  severity: 'down',
};

test('short spans: "40 s", "12 min", "2 h 14 min", "4 d 2 h", each number kept with its unit (design §5)', () => {
  for (const [seconds, words] of [
    [0, '0 s'],
    [40.9, '40 s'],
    [60, '1 min'],
    [720, '12 min'],
    [3599, '59 min'],
    [8 * 3600, '8 h'],
    [2 * 3600 + 14 * 60 + 59, '2 h 14 min'],
    [4 * 86400, '4 d'],
    [4 * 86400 + 2 * 3600 + 59 * 60, '4 d 2 h'],
    [-5, '0 s'],
  ]) {
    assert.equal(span(seconds), nb(words), `${seconds} s`);
  }
  assert.equal(span(4 * 86400 + 3600), '4\u00a0d\u00a01\u00a0h', 'no line can end inside "4 d 1 h"');
  assert.equal(span(null), '—');
});

test('the header says when the last check was, and the banner shows only while the report is stale or missing', () => {
  assert.equal(subtitle(fresh()), `Checked every minute · last check ${nb('40 s')} ago`);
  // Never run: no claim of checks that never happened (S2.2's page check, finding 4); loading keeps the plain line.
  assert.equal(subtitle(NEVER), 'Not checked yet');
  assert.equal(subtitle(undefined), 'Checked every minute', "loading, or the page couldn't load");
  assert.equal(historyEmpty(NEVER), 'No checks yet.');
  assert.equal(historyEmpty(fresh()), 'No problems in the last 30 days.');
  assert.equal(historyEmpty(stale()), 'No problems in the last 30 days.', 'a stale report still has its history');
  assert.equal(banner(fresh(), NOW), null);
  assert.equal(
    banner(stale(), NOW),
    `The health checker hasn't reported since 09:08 (${nb('12 min')} ago), so this page may be out of date. What to ` +
      'do: check its cron line on the server, or whether the disk is full.'
  );
  // A report from another day gives its date too.
  assert.match(
    banner(stale({ checked_at: at('22:10', 20), age_s: 40200 }), NOW),
    /since 20 Dec, 22:10 \(11\u00a0h\u00a010\u00a0min ago\)/
  );
  const never = "The health checker hasn't reported yet. What to do: check its cron line, and the folder it writes to.";
  assert.equal(banner(NEVER, NOW), never);
});

test('open problems: chip, line, since when, the effect and what to do; the checker itself is only the banner here', () => {
  const checker = { kind: 'checker', part: 'Health checker', line: "The health checker hasn't reported", since: null };
  const disk = { ...stopped, kind: 'disk', part: 'Server', line: 'The disk is nearly full', severity: 'warning' };
  assert.deepEqual(pageProblems(stale({ problems: [checker, stopped, disk] })), [stopped, disk]);
  assert.deepEqual(problemRow(stopped, NOW), {
    key: 'stopped/Background helper/The background helper has stopped',
    state: 'down',
    line: 'The background helper has stopped',
    since: `since 17 Dec, 08:13 (${nb('4 d 1 h')})`,
    when: `since 17 Dec, 08:13 (${nb('4 d 1 h')})`,
    effect: 'Last sign of life 08:13. Live quizzes can’t move on.',
    todo: 'restart it, then check its log.',
    link: null,
  });
  assert.equal(problemRow(disk, NOW).state, 'warning');
  // The never-run row, as the Overview and Needs attention list it: no since and no effect.
  const never = problemRow({
    ...checker,
    line: "The health checker hasn't reported yet",
    effect: '',
    todo: 'Check it.',
  });
  assert.deepEqual([never.since, never.effect, never.todo], ['', '', 'check it.'], 'the page adds "What to do:"');
  // With none open: all clear, unless the report is stale or missing.
  assert.deepEqual(noProblems(fresh(), NOW), { clear: true, text: 'All parts working' });
  // An AI that is off, or silent for less than half an hour, is no problem, but not all parts work (Phase 1.70).
  for (const state of ['off', 'not_answering', 'partly']) {
    const parts = [part('App server', 'ok'), part('AI: Claude', state)];
    assert.deepEqual(noProblems(fresh({ parts }), NOW), { clear: true, text: 'No open problems' }, state);
  }
  assert.deepEqual(noProblems(stale(), NOW), { clear: false, text: "Couldn't check · last 09:08: none open" });
  assert.deepEqual(noProblems(NEVER, NOW), { clear: false, text: "Couldn't check" });
});

test("an AI's problem: the action first on the Overview, a link to where to do it, and grey when it asks nothing", () => {
  const credit = {
    kind: 'ai_account',
    part: 'AI: Claude',
    line: "Claude's account has no credit left, so Gemini is doing its jobs",
    effect: 'People still get their results, but some take longer.',
    todo: 'Add credit to your Claude account.',
    since: at('06:20'),
    severity: 'warning',
    action: 'Add credit',
    link: { label: 'Open Claude billing', address: 'https://platform.claude.com/spending/billing' },
  };
  const row = problemRow(credit, NOW);
  assert.equal(row.when, `Add credit\u00a0· since 21 Dec, 06:20 (${nb('3 h')})`, 'the dot never starts a line');
  assert.equal(row.since, `since 21 Dec, 06:20 (${nb('3 h')})`, 'System health says the action in its own line');
  assert.equal(row.todo, 'add credit to your Claude account.');
  assert.deepEqual(row.link, { ...credit.link, outside: true });
  const link = { label: 'Change its model', address: '/owner/ai-models?change=quiz_marking' };
  assert.deepEqual(problemRow({ ...credit, link }, NOW).link, { ...link, outside: false });

  const silent = { ...credit, kind: 'ai_silent', severity: 'info', link: null, action: 'Nothing to do now' };
  assert.deepEqual([problemRow(silent, NOW).state, problemRow(silent, NOW).link], ['info', null]);
  assert.deepEqual([credit, silent, stopped].map(isInfo), [false, true, false]);
  // Words this app doesn't know yet, from a newer server, are a warning: never less than they are.
  assert.equal(problemRow({ ...credit, severity: 'critical' }, NOW).state, 'warning');
});

test('parts: chip, since and detail; one the last check missed says "Couldn\'t check" and when it was checked', () => {
  const health = fresh({
    parts: [
      part('App server', 'ok', { detail: 'Up since 18 Oct' }),
      part('Background helper', 'down', { since: at('08:13', 17), detail: 'The background helper has stopped' }),
      part('Emails', 'ok', { checked_at: at('09:12'), current: false, detail: 'Last sent 2 min ago' }),
      part('Health checker', 'ok'),
    ],
  });
  assert.deepEqual(partRows(health, NOW), [
    { part: 'App server', state: 'ok', since: 'since 21 Dec, 07:31', detail: 'Up since 18 Oct' },
    {
      part: 'Background helper',
      state: 'down',
      since: 'since 17 Dec, 08:13',
      detail: 'The background helper has stopped',
    },
    { part: 'Emails', state: 'unknown', since: 'Last checked 09:12', detail: '' },
    {
      part: 'Health checker',
      state: 'ok',
      since: 'since 21 Dec, 07:31',
      detail: `Last check ${nb('40 s')} ago · outside watcher pinged`,
    },
  ]);
  const checker = (extra) => partRows(fresh(extra), NOW).at(-1);
  assert.deepEqual(checker({ ping: { at: at('09:19'), result: 'success', reached: false, age_s: 40 } }), {
    part: 'Health checker',
    state: 'warning',
    since: '',
    detail: `Last check ${nb('40 s')} ago · outside watcher not reached`,
  });
  assert.equal(checker({ ping: null }).detail, `Last check ${nb('40 s')} ago`, 'no ping set up, as on dev');
  // Stale: the checker is down, and the parts it can't vouch for say so.
  const missed = { checked_at: at('09:08'), current: false };
  const old = stale({ parts: [part('App server', 'ok', missed), part('Health checker', 'ok', missed)] });
  assert.deepEqual(partRows(old, NOW), [
    { part: 'App server', state: 'unknown', since: 'Last checked 09:08', detail: '' },
    { part: 'Health checker', state: 'down', since: 'since 21 Dec, 09:08', detail: `Last check ${nb('12 min')} ago` },
  ]);
  assert.deepEqual(partRows(NEVER, NOW), []);
});

test('waiting work: "None" or "3 · oldest 12 min", warn past its line, and never 0 for a count it missed', () => {
  const rows = waitRows(
    fresh({
      waits: {
        marking: value(0, { oldest_s: null }),
        typed_answers: value(3, { oldest_s: 720, over: true }),
        homework: value(2, { oldest_s: 125, checked_at: at('09:12'), current: false }),
      },
    }),
    NOW
  );
  assert.deepEqual(
    rows.map((row) => row.label),
    [
      'Marking jobs waiting',
      'Typed answers waiting for the AI',
      'Homework past its deadline, still open',
      'Emails waiting to send',
    ]
  );
  assert.deepEqual(rows[0], {
    key: 'marking',
    label: 'Marking jobs waiting',
    value: 'None',
    quiet: false,
    over: false,
  });
  assert.deepEqual([rows[1].value, rows[1].over], [`3 · oldest ${nb('12 min')}`, true]);
  assert.deepEqual([rows[2].value, rows[2].quiet, rows[2].over], ["Couldn't check · last 09:12: 2", true, false]);
  assert.deepEqual([rows[3].value, rows[3].quiet], ["Couldn't check", true], 'not in the report at all');
  const missed = waitRows(fresh({ waits: { marking: value(0, { current: false, checked_at: at('09:12') }) } }), NOW);
  assert.equal(missed[0].value, "Couldn't check · last 09:12: None");
  assert.equal(
    waitRows(fresh({ waits: { emails: value(null) } }), NOW)[3].value,
    "Couldn't check",
    'no sum: no number'
  );
  assert.equal(waitRows(fresh({ waits: { emails: value(4, { oldest_s: null }) } }), NOW)[3].value, '4');
  // A stale report says "Couldn't check · last 09:08" once, under the card's title, and each row keeps its last value,
  // quiet and without the prefix (S2.2's page check, finding 6); a fresh report gives no such line.
  const missedAll = { checked_at: at('09:08'), current: false };
  const old = stale({ waits: { marking: value(3, { oldest_s: 720, over: true, ...missedAll }) } });
  assert.equal(staleLine(old, NOW), "Couldn't check · last 09:08");
  assert.deepEqual(waitRows(old, NOW)[0], {
    key: 'marking',
    label: 'Marking jobs waiting',
    value: '3',
    quiet: true,
    over: false,
  });
  assert.deepEqual([waitRows(old, NOW)[1].value, waitRows(old, NOW)[1].quiet], ["Couldn't check", true]);
  for (const none of [fresh(), NEVER, undefined]) assert.equal(staleLine(none, NOW), null);
});

test('limits: their words, warn past the line but never for memory, and who holds the app account’s connections', () => {
  const byProcess = [
    { process: 'api', part: 'App server', count: 4 },
    { process: 'family-activities', part: 'Parent activities', count: 2 },
    { process: 'teacher-worker', part: 'Background helper', count: 1 },
    { process: 'health', part: 'App server', count: 1 },
    { process: 'family-chat', part: 'Parent chat', count: 1 },
    { process: 'alerts', part: 'Health checker', count: 1 },
  ];
  const rows = limitRows(
    fresh({
      limits: {
        connections_account: value(50, { limit: 60, line: 48, over: true, by_process: byProcess }),
        connections_all: value(70, { limit: 97, line: 77 }),
        disk: value(63, { line: 85, checked_at: at('09:12'), current: false }),
        memory: value(41.5, { line: null, over: true }),
        backup: value(at('02:00'), { line_h: 26 }),
        certificate: value(`${year + 1}-02-16T12:00:00Z`, { line_d: 14 }),
      },
    }),
    NOW
  );
  assert.deepEqual(
    rows.map((row) => [row.label, row.value, row.over]),
    [
      ['Database connections, app account', '50 of 60', true],
      ['Database connections, all', '70 of 97', false],
      ['Disk', "Couldn't check · last 09:12: 63% used", false],
      ['Memory', '42% free', false],
      ['Last backup', `21 Dec, 02:00 (${nb('7 h 20 min')} ago)`, false],
      ['Certificate', `valid until 16 Feb ${year + 1}`, false],
    ]
  );
  assert.equal(rows[0].note, 'App server 5 · Background helper 1 · Parent parts 3 · Health checker 1');
  const missed = limitRows(fresh({ limits: { connections_account: value(9, { limit: 60, current: false }) } }), NOW);
  assert.equal(missed[0].note, undefined, 'an old share is not shown as current');
  // A stale report: the last value alone, quiet, under the card's one line.
  const old = limitRows(
    stale({ limits: { disk: value(63, { line: 85, checked_at: at('09:08'), current: false }) } }),
    NOW
  );
  assert.deepEqual([old[2].value, old[2].quiet, old[2].over], ['63% used', true, false]);
  assert.deepEqual(
    limitRows(NEVER, NOW).map((row) => row.value),
    Array(6).fill("Couldn't check")
  );
  assert.equal(
    connectionShares([
      { process: 'psql', part: 'Other', count: 2 },
      { process: 'alerts', part: 'Health checker', count: 1 },
      { process: 'api', part: 'App server', count: 5 },
    ]),
    'App server 5 · Health checker 1 · Other 2'
  );
});

test('the last 30 days: how long each lasted or "Still open", and whether anyone was emailed', () => {
  const opened = at('07:00');
  assert.deepEqual(lasted({ opened_at: opened, closed_at: null }), { text: 'Still open', tone: 'warn' });
  assert.deepEqual(lasted({ opened_at: opened, closed_at: at('09:14') }), { text: nb('2 h 14 min') });
  // A date's reminder is told and over in the same minute: "0 s" would say nothing (Phase 1.70).
  assert.deepEqual(lasted({ kind: 'ai_date', opened_at: opened, closed_at: opened }), { text: '—', tone: 'quiet' });
  const mail = (result, type = 'problem') => ({ emails: [{ type, at: at('07:03'), result }] });
  assert.deepEqual(emailed(mail('sent')), { text: '21 Dec, 07:03' });
  assert.deepEqual(emailed(mail('trying')), { text: 'Trying again', tone: 'quiet' });
  assert.deepEqual(emailed(mail('failed')), { text: 'Failed', tone: 'warn' });
  for (const none of [mail('quiet'), mail('limited'), mail('sent', 'back_to_normal'), { emails: [] }, {}]) {
    assert.deepEqual(emailed(none), { text: 'Not emailed', tone: 'quiet' });
  }
  // The first alert email decides, not a later back-to-normal one.
  const both = { emails: [mail('failed').emails[0], { type: 'back_to_normal', at: at('08:00'), result: 'sent' }] };
  assert.deepEqual(emailed(both), { text: 'Failed', tone: 'warn' });
});
