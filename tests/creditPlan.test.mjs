// Plans and the organisation's numbers in credits (Phase 1.61, C5; SOT-9, design §3.3 and §3.8): the plan card's allowance line and
// its link to Usage, the school's "for each teacher" line, and the Members table's credits column.
// Area: settings
import test from 'node:test';
import assert from 'node:assert/strict';
import { bundleOf } from './plansBundle.mjs';

const r = await bundleOf(`export * from './src/areas/settings/planCard.js';
export * from './src/areas/organizations/teacherRules.js';
export { readPlanMe, readOrgUsage } from './src/services/plansService.js';`);

const NOW = Date.parse('2026-12-08T12:00:00Z');
const monthRow = {
  unit: 'credits',
  period: 'month',
  limit: 8000,
  used: 1240,
  left: 6760,
  resets_at: '2027-01-01T00:00:00Z',
};
const trialRow = {
  unit: 'credits',
  period: 'total',
  limit: 2000,
  used: 100,
  left: 1900,
  ends_at: '2027-01-07T00:00:00Z',
};
const meOf = (plan, row, rest = {}) =>
  r.readPlanMe({
    launched: true,
    plan: { code: 'x', name: 'Teacher Free', status: 'free', ...plan },
    credits_on: Boolean(row),
    payments: 'off',
    allowances: row
      ? [row]
      : [{ unit: 'script', period: 'month', limit: 30, used: 2, resets_at: '2027-01-01T00:00:00Z' }],
    ...rest,
  });

test('the free plan card: its credits line replaces "Allowances reset on", and it links to Usage', () => {
  const card = r.personalCard(meOf({}, monthRow), NOW);
  assert.deepEqual(card.lines, ['Free for good.', '8,000 credits a month · credits renew on 1 January']);
  assert.deepEqual(card.link, { label: 'See your usage →', to: '/settings/usage' });
});

test("a trial keeps its own lines and adds the trial's credits line", () => {
  const card = r.personalCard(
    meOf({ status: 'trial', name: 'Teacher Trial', period_end: '2027-01-07T00:00:00Z' }, trialRow),
    NOW
  );
  assert.equal(card.lines.at(-1), '2,000 credits for your trial · ends 6 January');
  assert.ok(card.lines.length >= 2); // the trial's own lines stay
  assert.equal(card.link.to, '/settings/usage');
});

test("with credits off the card is today's: no credits line and no link", () => {
  const card = r.personalCard(meOf({}, null), NOW);
  assert.deepEqual(card.lines, ['Free for good. Allowances reset on 1 Jan 2027.']);
  assert.equal(card.link, undefined);
});

test("the school's plan card says what each teacher gets, unless it is a trial or has ended", () => {
  const school = { name: 'School', status: 'active', source: 'invoice' };
  const seats = { total: 35, used: 13 };
  const card = r.organisationCard(meOf(school, monthRow, { seats }), NOW);
  assert.equal(card.lines.at(-1), '8,000 credits a month for each teacher');
  assert.ok(
    !r
      .organisationCard(meOf({ ...school, status: 'trial' }, trialRow, { seats }), NOW)
      .lines.some((line) => line.includes('each teacher'))
  );
  assert.ok(
    !r
      .organisationCard(meOf({ ...school, status: 'ended' }, { ...monthRow, limit: 0 }, { seats }), NOW)
      .lines.some((line) => line.includes('each teacher'))
  );
  assert.ok(
    !r.organisationCard(meOf(school, null, { seats }), NOW).lines.some((line) => line.includes('each teacher'))
  );
});

const usage = r.readOrgUsage({
  month: '2026-12',
  members: [
    { user_id: 'a', name: 'Priya', credits: { period: 'month', used: 1240, limit: 8000 } },
    { user_id: 'b', name: 'Sam', credits: { period: 'month', used: 7320, limit: 8000 } },
    { user_id: 'c', name: 'Old' },
  ],
});

test('the Members column: "1,240 of 8,000", and "running low" from 80% used', () => {
  const column = r.creditColumn(meOf({ name: 'School', status: 'active' }, monthRow), usage);
  assert.equal(column.title, 'Credits this month');
  assert.deepEqual(column.cells.get('a'), { text: '1,240 of 8,000', low: false });
  assert.deepEqual(column.cells.get('b'), { text: '7,320 of 8,000', low: true });
  assert.deepEqual(column.cells.get('c'), { text: '—', low: false }); // no credits read for this one
  assert.equal(r.creditCell({ period: 'month', used: 6399, limit: 8000 }).low, false);
  assert.equal(r.creditCell({ period: 'month', used: 6400, limit: 8000 }).low, true);
});

test('the column in an organisation\'s trial is "Credits in the trial", and an ended organisation shows dashes', () => {
  const trial = r.creditColumn(meOf({ name: 'Organisation trial', status: 'trial' }, trialRow), usage);
  assert.equal(trial.title, 'Credits in the trial');
  const ended = r.creditColumn(meOf({ name: 'School', status: 'ended' }, { ...monthRow, limit: 0 }), usage);
  assert.deepEqual(ended.cells.get('a'), { text: '—', low: false });
});

test("while credits are off the column stays today's AI requests", () => {
  assert.equal(r.creditColumn(meOf({ name: 'School', status: 'active' }, null), usage), null);
  assert.equal(r.creditColumn(null, usage), null);
});

test("a phone card's credits line carries the same words", () => {
  assert.equal(
    r.creditLine('Credits this month', { text: '1,240 of 8,000', low: false }),
    'Credits this month: 1,240 of 8,000'
  );
  assert.equal(
    r.creditLine('Credits this month', { text: '7,320 of 8,000', low: true }),
    'Credits this month: 7,320 of 8,000 · running low'
  );
});
