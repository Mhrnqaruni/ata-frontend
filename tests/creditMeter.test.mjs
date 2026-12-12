// The Usage page in credits (Phase 1.61, C2; SOT-7, design §3.4): "Your credits" for a month, a Personal trial, an organisation's
// trial and an ended organisation, its named meter and value text, "Running low" from 80% and "None left" at 0, the price
// list, and this month's credits by action.
// Area: settings
import test from 'node:test';
import assert from 'node:assert/strict';
import { bundleOf } from './plansBundle.mjs';

const r = await bundleOf(`export * from './src/areas/settings/meters.js';
export * from './src/areas/settings/usageHistory.js';
export { readPlanMe, readUsage } from './src/services/plansService.js';`);

const NOW = Date.parse('2026-12-08T12:00:00Z');
const plan = { code: 'teacher_free', name: 'Teacher Free', status: 'free' };
const monthRow = {
  unit: 'credits',
  period: 'month',
  limit: 8000,
  used: 1240,
  left: 7060,
  resets_at: '2027-01-01T00:00:00Z',
  held: 40,
};
const trialRow = {
  ...monthRow,
  period: 'total',
  limit: 2000,
  used: 1780,
  left: 220,
  held: 0,
  resets_at: null,
  ends_at: '2027-01-07T00:00:00Z',
  after: { plan: 'Teacher Free', limit: 500, period: 'month' },
};
const FIRST_SET = { unit: 'credits', kind: 'first_class_set', left: 300, total: 300, expires_at: null };
const meOf = (row, rest = {}) =>
  r.readPlanMe({
    launched: true,
    plan,
    credits_on: true,
    costs: { script: 10, feedback_document: 15, quiz_ai: 2, assessment: 2, other: 1 },
    pages_per_script: 4,
    admins: ['Priya Sample'],
    allowances: [row],
    grants: [FIRST_SET],
    ...rest,
  });
const meter = (row, rest, options) => r.creditMeter(meOf(row, rest), { now: NOW, ...options });

test("a month: the balance is the API's left, the meter is named, and the lines explain the parts", () => {
  const m = meter(monthRow);
  assert.equal(m.mode, 'month');
  assert.equal(m.left, 7060);
  assert.equal(m.name, 'Credits used this month');
  assert.equal(m.value, '1,240 of 8,000 credits used this month');
  assert.deepEqual(m.bar, { fill: 16, tone: 'ok' });
  assert.equal(m.renew, 'Credits renew on 1 January');
  assert.equal(m.chip, null);
  assert.equal(m.waits, null);
  assert.deepEqual(
    m.lines.map((line) => line.text),
    ['Includes 300 credits for your first class (no end date)', '40 held for work in progress']
  );
  assert.deepEqual(
    m.lines.map((line) => line.icon),
    ['info', 'hourglass']
  );
});

test("lines show only what applies: a used-up first class set, no held credits and an owner's grant", () => {
  const none = meter({ ...monthRow, held: 0 }, { grants: [{ ...FIRST_SET, left: 0 }] });
  assert.deepEqual(none.lines, []);
  const extra = meter(monthRow, {
    grants: [
      { unit: 'credits', kind: 'extra', left: 100, total: 100, expires_at: '2027-02-01T00:00:00Z' },
      { unit: 'credits', kind: 'extra', left: 50, total: 50, expires_at: null },
    ],
  });
  assert.equal(extra.lines[0].text, 'Includes 100 extra credits from MySmartTeach (until 31 January)');
  assert.equal(extra.lines[1].text, 'Includes 50 extra credits from MySmartTeach (no end date)');
});

test('from 80% used it says "Running low" in words, with what happens next; the bar warns', () => {
  const justUnder = meter({ ...monthRow, used: 6399, left: 1601 }, { grants: [] });
  assert.equal(justUnder.chip, null);
  assert.equal(justUnder.bar.tone, 'ok');
  const low = meter({ ...monthRow, used: 6400, left: 1600, held: 0 }, { grants: [] });
  assert.deepEqual(low.chip, { id: 'low', label: 'Running low' });
  assert.equal(low.waits, "When they run out, you can't start new AI work until 1 January.");
  assert.equal(low.bar.tone, 'warn');
});

test('at 0 left it says "None left" and when new work can start', () => {
  const none = meter({ ...monthRow, used: 8000, left: 0, held: 0 }, { grants: [] });
  assert.deepEqual(none.chip, { id: 'none', label: 'None left' });
  assert.equal(none.waits, "You can't start new AI work until 1 January.");
  assert.deepEqual(none.bar, { fill: 100, tone: 'warn' });
  // Extra credits still left, though the month's amount is used up: running low, not none.
  const extra = meter(
    { ...monthRow, used: 8000, left: 100, held: 0 },
    { grants: [{ unit: 'credits', kind: 'extra', left: 100 }] }
  );
  assert.equal(extra.chip.id, 'low');
});

test('a Personal trial: the trial\'s own lines, "Credits used", and the waiting lines name the trial\'s end', () => {
  const m = meter(trialRow, { grants: [] });
  assert.equal(m.mode, 'trial');
  assert.equal(m.name, 'Credits used');
  assert.equal(m.value, '1,780 of 2,000 credits used');
  assert.equal(m.renew, null);
  assert.equal(m.trial.line, 'Your trial: 2,000 credits · ends 6 January · then 500 a month on Teacher Free');
  assert.equal(m.trial.unused, 'Unused trial credits end on 6 January.');
  assert.equal(m.chip.label, 'Running low');
  assert.equal(m.waits, "When they run out, you can't start new AI work until your trial ends on 6 January.");
  const out = meter({ ...trialRow, used: 2000, left: 0 }, { grants: [] });
  assert.equal(out.chip.label, 'None left');
  assert.equal(out.waits, "You can't start new AI work until your trial ends on 6 January.");
});

test("an organisation's trial: its own words to a member and to an admin, in place of the waiting lines", () => {
  const orgRow = { ...trialRow, after: null };
  const member = meter(orgRow, { grants: [] }, { organisation: true, orgName: 'Oak Primary School' });
  assert.equal(member.mode, 'org-trial');
  assert.equal(member.trial, null);
  assert.equal(member.waits, null);
  assert.deepEqual(member.notes, [
    { text: "Your organisation's trial ends on 6 January. Ask an admin (Priya Sample) about what comes next." },
  ]);
  const admin = meter(orgRow, { grants: [] }, { organisation: true, admin: true, orgName: 'Oak Primary School' });
  assert.deepEqual(admin.notes, [
    {
      text: 'After 6 January, AI work in Oak Primary School pauses until it has a plan. ',
      link: 'Contact us',
      after: '.',
    },
  ]);
});

test('an ended organisation shows its one sentence in place of the meter', () => {
  const m = meter(
    { ...monthRow, limit: 0, used: 0, left: 0, held: 0 },
    { plan: { ...plan, status: 'ended' } },
    { organisation: true }
  );
  assert.equal(m.mode, 'ended');
  assert.equal(m.bar, null);
  assert.deepEqual(m.notes, [{ text: "This organisation's plan has ended, so new AI work is paused." }]);
});

test("with credits off there is no credits meter, and the unit rows are today's", () => {
  const me = r.readPlanMe({
    launched: true,
    plan,
    allowances: [{ unit: 'script', period: 'month', limit: 30, used: 2 }],
  });
  assert.equal(r.creditMeter(me, { now: NOW }), null);
  assert.equal(r.usageRows(me, NOW).month.length, 1);
});

test('the price list: every kind of AI work with its cost, the hint naming the pages for marking', () => {
  const rows = r.costRows(meOf(monthRow));
  assert.deepEqual(
    rows.map((row) => [row.name, row.cost]),
    [
      ['Marking', 10],
      ['A feedback document for one student', 15],
      ['A quiz made with AI or imported', 2],
      ['Starting an assessment', 2],
      ['Other AI help', 1],
    ]
  );
  assert.equal(rows[0].hint, "per 4 pages of a student's paper");
  assert.equal(rows[4].hint, 'a Smart toolkit request, an Assistant message, reading a class list');
  assert.equal(r.costRows(meOf(monthRow, { pages_per_script: 5 }))[0].hint, "per 5 pages of a student's paper");
  assert.deepEqual(r.costRows(meOf(monthRow, { costs: {} })), []); // costs not sent yet: no rows
});

const usage = r.readUsage({
  months: [
    {
      month: '2026-12',
      units: { script: 96, feedback_document: 12, quiz_ai: 20, assessment: 10, other: 40 },
      credits: { total: 1240, units: { script: 960, feedback_document: 180, quiz_ai: 40, assessment: 20, other: 40 } },
    },
    { month: '2026-11', units: { script: 5 }, credits: null },
  ],
});

test("this month by action, in the design's order, each with its count as the hint", () => {
  const month = r.creditMonth(usage, '2026-12-08');
  assert.equal(month.name, 'December');
  assert.deepEqual(
    month.rows.map((row) => [row.name, row.count, row.credits]),
    [
      ['Marking scripts', '96 scripts', 960],
      ['Feedback documents', '12 documents', 180],
      ['Quizzes made with AI or imported', '20 quizzes', 40],
      ['Starting assessments', '10 assessments', 20],
      ['Other AI help', '40 requests', 40],
    ]
  );
});

test('actions with no credits are left out, and an empty month has no rows', () => {
  const partial = r.readUsage({
    months: [
      { month: '2026-12', units: { script: 1, other: 0 }, credits: { total: 10, units: { script: 10, other: 0 } } },
    ],
  });
  assert.deepEqual(
    r.creditMonth(partial, '2026-12-08').rows.map((row) => row.unit),
    ['script']
  );
  assert.equal(r.creditMonth(partial, '2026-12-08').rows[0].count, '1 script');
  const empty = r.creditMonth(usage, '2027-01-03'); // no row for January yet
  assert.equal(empty.name, 'January');
  assert.deepEqual(empty.rows, []);
  assert.deepEqual(
    r.creditMonth(r.readUsage({ months: [{ month: '2026-12', units: {}, credits: null }] }), '2026-12-08').rows,
    []
  );
});

test("Last 12 months: only the months since credits started, newest first, on the meter's scale", () => {
  const history = r.readUsage({
    months: [
      { month: '2026-12', units: {}, credits: { total: 4000, units: {} } },
      { month: '2026-11', units: {}, credits: { total: 9000, units: {} } },
      { month: '2026-10', units: {}, credits: null }, // before credits began: not listed
    ],
  });
  assert.deepEqual(
    r.creditMonths(history, 8000).map((row) => [row.label, row.total, row.fill]),
    [
      ['Dec', 4000, 50],
      ['Nov', 9000, 100], // capped at full width
    ]
  );
  assert.deepEqual(
    r.creditMonths(history, 0).map((row) => row.fill),
    [null, null]
  ); // an ended organisation: no bars
  const many = r.readUsage({
    months: Array.from({ length: 14 }, (_, index) => ({
      month: `2026-${String(12 - (index % 12)).padStart(2, '0')}`,
      units: {},
      credits: { total: 1, units: {} },
    })),
  });
  assert.equal(r.creditMonths(many, 100).length, 12);
});
