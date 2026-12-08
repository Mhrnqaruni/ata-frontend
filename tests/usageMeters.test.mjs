// The usage meters and the history (Phase 1.53, S5.2; design §3.5 with design §0): the bar and words of each limit, soft limits
// with their tick and ceiling, one-time allowances as sub-rows, a Today row for each daily limit, "34 of 30 used", units held
// by work in progress, and the History card's months, chart and tables.
// Area: settings
import test from 'node:test';
import assert from 'node:assert/strict';
import { bundleOf } from './plansBundle.mjs';

const r = await bundleOf(`export * from './src/areas/settings/meters.js';
export * from './src/areas/settings/usageHistory.js';
export { readPlanMe, readUsage, readOrgUsage } from './src/services/plansService.js';`);

const NOW = Date.parse('2026-11-24T12:00:00Z');
const month = (unit, limit, used, rest = {}) => ({
  unit,
  period: 'month',
  limit,
  used,
  resets_at: '2026-12-01T00:00:00Z',
  ...rest,
});
const row = (allowance, options = {}) =>
  r.meterRow(r.readPlanMe({ plan: { name: 'x' }, allowances: [allowance] }).allowances[0], { now: NOW, ...options });

test('a hard limit shows "24 of 30 used", the bar, and how many are left', () => {
  const meter = row(month('script', 30, 24));
  assert.equal(meter.label, 'Marked scripts');
  assert.equal(meter.right, '24 of 30 used');
  assert.deepEqual(meter.bar, { fill: 80, tone: 'warn', tick: null });
  assert.deepEqual(meter.left, { text: '6 left', tone: 'warn' });
});

test('the bar warns from 80% and goes bad at the limit, with the words in the same tone', () => {
  assert.equal(row(month('script', 100, 79)).bar.tone, 'ok');
  assert.equal(row(month('script', 100, 80)).bar.tone, 'warn');
  assert.equal(row(month('quiz_ai', 5, 5)).bar.tone, 'bad');
  assert.deepEqual(row(month('quiz_ai', 5, 5)).left, { text: '0 left', tone: 'bad' });
  assert.equal(row(month('feedback_document', 30, 25)).left.tone, 'warn');
});

test('above a hard limit it says "34 of 30 used", with a full bar and none left', () => {
  const meter = row(month('script', 30, 34));
  assert.equal(meter.right, '34 of 30 used');
  assert.equal(meter.bar.fill, 100);
  assert.equal(meter.bar.tone, 'bad');
  assert.equal(meter.left.text, '0 left');
});

test('one-time allowances are sub-rows, the parent gives the total, and it never warns while some are left', () => {
  const grants = r.readPlanMe({
    plan: { name: 'x' },
    grants: [
      { unit: 'script', kind: 'first_class_set', left: 12, total: 30 },
      { unit: 'script', kind: 'extra', left: 50, expires_at: '2026-12-31T23:59:59Z' },
      { unit: 'assessment', kind: 'extra', left: 3 },
    ],
  }).grants;
  const meter = row(month('script', 30, 30), { grants });
  assert.equal(meter.left.text, '0 left this month · 62 in all');
  assert.equal(meter.bar.tone, 'ok'); // used up this month, but scripts are still available
  assert.equal(meter.left.tone, 'ok');
  assert.deepEqual(
    meter.subs.map((sub) => [sub.label, sub.right]), // text only: the bar would fill with what is used, the text counts what is left
    [
      ['First class set', '12 of 30 left'],
      ['Extra from MySmartTeach · until 31 Dec', '50 left'],
    ]
  );
  const spent = row(month('script', 30, 30), { grants: [] });
  assert.equal(spent.bar.tone, 'bad'); // with nothing else to use it does warn
});

test('a soft limit shows what is included, a tick at it, and the words up to the ceiling', () => {
  const soft = (used) => row({ unit: 'script', period: 'month', limit: 300, used, soft: true, ceiling: 400 });
  const over = soft(312);
  assert.equal(over.right, '312 used · 300 included');
  assert.deepEqual(over.bar, { fill: 78, tone: 'warn', tick: 75 });
  assert.deepEqual(over.left, { text: '88 left until 400', tone: 'warn' });
  assert.deepEqual(soft(100).left, { text: '200 left', tone: 'ok' });
  assert.equal(soft(100).bar.tone, 'ok');
  assert.equal(soft(240).bar.tone, 'warn'); // from 80% of what is included
  const full = soft(400);
  assert.equal(full.bar.tone, 'bad');
  assert.deepEqual(full.left, {
    text: 'Fair-use limit reached. ',
    link: 'Get in touch',
    after: ' for more.',
    tone: 'bad',
  });
});

test('a unit with no limit says how many were used and draws no bar', () => {
  const meter = row({ unit: 'assessment', period: 'month', limit: null, used: 14 });
  assert.equal(meter.right, '14 used');
  assert.equal(meter.bar, null);
  assert.equal(meter.left, null);
  assert.equal(meter.note, 'No limit');
});

test('a daily limit is a Today row, with the reset in UK time', () => {
  const meter = row({ unit: 'other', period: 'day', limit: 50, used: 12 }, { today: true });
  assert.equal(meter.label, 'Smart toolkit, Assistant and more');
  assert.equal(meter.right, '12 of 50 used');
  assert.equal(meter.left.text, '38 left · resets at midnight UK time');
  assert.deepEqual(meter.bar, { fill: 24, tone: 'ok', tick: null });
});

test('units held by work in progress are named beside what is left', () => {
  assert.equal(row(month('script', 30, 24, { held: 10 })).held, '10 held by work in progress');
  assert.equal(row(month('script', 30, 24)).held, null);
  const read = r.readPlanMe({ plan: { name: 'x' }, allowances: [month('script', 30, 24)], held: { script: 6 } });
  assert.equal(r.meterRow(read.allowances[0], { now: NOW }).held, '6 held by work in progress');
});

test("the page's rows come in the design's order, with a Today row for each daily limit", () => {
  const me = r.readPlanMe({
    plan: { name: 'Teacher Pro', status: 'trial' },
    trial_days_left: 23,
    allowances: [
      month('quiz_ai', 100, 9),
      { unit: 'other', period: 'day', limit: 100, used: 31 },
      month('script', 300, 120, { soft: true, ceiling: 450 }),
      { unit: 'script', period: 'day', limit: 60, used: 24 },
      month('assessment', null, 14),
      month('feedback_document', 300, 40),
      { unit: 'assessment', period: 'day', limit: 20, used: 3 },
    ],
  });
  const rows = r.usageRows(me, NOW);
  assert.deepEqual(
    rows.month.map((m) => m.label),
    ['Marked scripts', 'Assessments started', 'Feedback documents', 'Quizzes made with AI']
  );
  assert.deepEqual(
    rows.today.map((m) => m.label),
    ['Marked scripts', 'Assessments started', 'Smart toolkit, Assistant and more']
  );
  assert.equal(rows.today[0].right, '24 of 60 used');
});

test('the header line says the plan and when it resets, with the trial days', () => {
  const allowances = [month('script', 10, 4)];
  const header = (plan, rest = {}, options = {}) =>
    r.usageHeader(r.readPlanMe({ plan, allowances, ...rest }), { now: NOW, ...options });
  assert.equal(header({ name: 'Teacher Free', status: 'free' }), 'Teacher Free · resets on 1 Dec');
  assert.equal(
    header({ name: 'Teacher Pro', status: 'trial' }, { trial_days_left: 23 }),
    'Teacher Pro, free trial, 23 days left · resets on 1 Dec' // the days follow "free trial", not the reset date
  );
  assert.equal(
    header({ name: 'Teacher Pro', status: 'trial' }, { trial_days_left: 1, allowances: [] }),
    'Teacher Pro, free trial, 1 day left'
  );
  assert.equal(header({ name: 'Teacher Pro', status: 'early_access' }), 'Teacher Pro, early access · resets on 1 Dec');
  assert.equal(
    header({ name: 'School', status: 'active' }, {}, { organisation: true }),
    'School plan · resets on 1 Dec'
  );
});

const usage = r.readUsage({
  months: [
    {
      month: '2026-10',
      units: { script: 40 },
      days: [{ day: '2026-10-05', scripts: 8 }],
      assessments: [],
    },
    {
      month: '2026-11',
      units: [
        { unit: 'script', used: 24 },
        { unit: 'assessment', used: 2 },
      ],
      days: [
        { day: '2026-11-03', scripts: 24 },
        { day: '2026-11-10', scripts: 6 },
      ],
      assessments: Array.from({ length: 12 }, (_, i) => ({
        id: `a${i}`,
        name: `Test ${i}`,
        created_at: '2026-11-03T09:00:00Z',
        scripts: i + 1,
      })),
    },
  ],
});

test('the history reads the months newest first and offers them by name', () => {
  assert.deepEqual(
    usage.months.map((m) => m.month),
    ['2026-11', '2026-10']
  );
  assert.deepEqual(r.monthOptions(usage), [
    { value: '2026-11', label: 'November 2026' },
    { value: '2026-10', label: 'October 2026' },
  ]);
  assert.deepEqual(r.monthOptions(undefined), []);
});

test("a month's units are the five in teachers' words, with none used as 0", () => {
  assert.deepEqual(
    r.kindRows(usage.months[0]).map((k) => [k.label, k.used]),
    [
      ['Marked scripts', 24],
      ['Assessments started', 2],
      ['Feedback documents', 0],
      ['Quizzes made with AI', 0],
      ['Smart toolkit, Assistant and more', 0],
    ]
  );
});

test('the chart has a bar for each day up to today in this month, and every day in an earlier one', () => {
  assert.equal(r.daysToDraw('2026-11', '2026-11-24'), 24);
  assert.equal(r.daysToDraw('2026-10', '2026-11-24'), 31);
  assert.equal(r.daysToDraw('2026-02', '2026-11-24'), 28);
  const chart = r.chartBars(usage.months[0], '2026-11-24');
  assert.equal(chart.bars.length, 24);
  assert.equal(chart.peak, 24);
  assert.deepEqual(chart.bars[2], { day: '2026-11-03', label: '3 Nov', scripts: 24, height: 100 });
  assert.equal(chart.bars[9].height, 25); // 6 of 24
  assert.equal(chart.bars[0].height, 0);
  assert.equal(r.barTip(chart.bars[2]), '3 Nov: 24 scripts');
  assert.equal(r.barTip({ label: '10 Nov', scripts: 1 }), '10 Nov: 1 script');
  assert.equal(r.chartBars({ month: '2026-11', days: [] }, '2026-11-24').peak, 0);
});

test('the by-assessment table shows ten rows, then all of them on Show all', () => {
  const first = r.assessmentRows(usage.months[0]);
  assert.equal(first.rows.length, 10);
  assert.equal(first.more, true);
  const all = r.assessmentRows(usage.months[0], true);
  assert.equal(all.rows.length, 12);
  assert.equal(all.more, false);
  assert.deepEqual(r.assessmentRows(usage.months[1]), { rows: [], more: false });
});

test("an organisation's usage lists each member, former ones too, with their units and limits", () => {
  const read = r.readOrgUsage({
    month: '2026-11',
    members: [
      { user_id: 'u1', name: 'Sam Lee', units: { script: 128 }, limits: { script: 300 } },
      { user_id: 'u2', name: 'Ana Diaz', status: 'removed', units: [{ unit: 'script', used: 7 }] },
    ],
  });
  assert.equal(read.month, '2026-11');
  assert.deepEqual(
    read.members.map((m) => [m.id, m.former, m.units.script, m.limits.script ?? null]),
    [
      ['u1', false, 128, 300],
      ['u2', true, 7, null],
    ]
  );
});
