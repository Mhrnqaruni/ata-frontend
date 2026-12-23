// The owner's business and list pages' rules (Phase 1.53, S6.3; design §3.12; SOT-9; R40): the UK month and stepping it,
// where a row of a list opens, and the words of the business tiles and its cost table.
// Area: owner
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  COST_CAPTION,
  conversionWords,
  costRows,
  economicsRow,
  notPayingWords,
  payingWords,
} from '../src/areas/owner/billing/businessRules.js';
import { changeLink, spaceLink } from '../src/areas/owner/billing/links.js';
import { currentMonth, hasNextMonth, monthLabel, readMonth, shiftMonth } from '../src/areas/owner/billing/months.js';

const NOW = new Date('2026-11-24T12:00:00Z');
const params = (text) => new URLSearchParams(text);

test('the month is the UK month: late on 30 June UTC is already July in London', () => {
  assert.equal(currentMonth(NOW), '2026-11');
  assert.equal(currentMonth(new Date('2026-06-30T23:30:00Z')), '2026-07');
  assert.equal(currentMonth(new Date('2026-12-31T23:30:00Z')), '2026-12', 'winter: London is UTC');
});

test('stepping a month crosses a year, and the month reads in words', () => {
  assert.equal(shiftMonth('2026-11', -1), '2026-10');
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(shiftMonth('2026-11', -12), '2025-11');
  assert.equal(monthLabel('2026-11'), 'November 2026');
  assert.equal(monthLabel('2027-01'), 'January 2027');
});

test('the month in the address is used when it is real and not still to come', () => {
  assert.equal(readMonth(params(''), NOW), '2026-11');
  assert.equal(readMonth(params('month=2026-09'), NOW), '2026-09');
  assert.equal(readMonth(params('month=2026-11'), NOW), '2026-11');
  assert.equal(readMonth(params('month=2027-02'), NOW), '2026-11', 'a month that has not started is this one');
  assert.equal(readMonth(params('month=2026-13'), NOW), '2026-11');
  assert.equal(readMonth(params('month=last'), NOW), '2026-11');
  assert.equal(hasNextMonth('2026-10', NOW), true);
  assert.equal(hasNextMonth('2026-11', NOW), false);
});

test('a row opens its account: an organisation, a teacher, or the space itself', () => {
  assert.equal(spaceLink({ kind: 'organization', space_id: 'org-1', user_id: 'u1' }), '/owner/organizations/org-1');
  assert.equal(spaceLink({ kind: 'personal', space_id: 'sp-1', user_id: 'u1' }), '/owner/users/u1');
  assert.equal(spaceLink({ kind: 'personal', space_id: 'sp-1', user_id: null }), '/owner/organizations/sp-1');
  assert.equal(spaceLink({ kind: 'personal', space_id: null, user_id: null }), null);
  assert.equal(spaceLink({ kind: 'organization', space_id: 'a b', user_id: null }), '/owner/organizations/a%20b');
});

test('a recorded change opens what it was done to', () => {
  const to = (kind, id) => changeLink({ target_kind: kind, target_id: id });
  assert.equal(to('space', 'org-1'), '/owner/organizations/org-1');
  assert.equal(to('user', 'u9'), '/owner/users/u9');
  assert.equal(to('plan', 'teacher_pro'), '/owner/plans/teacher_pro');
  assert.equal(to('settings', 'settings'), '/owner/plan-settings');
  for (const action of ['set_ai_model', 'set_claude'])
    assert.equal(changeLink({ target_kind: 'settings', target_id: null, action }), '/owner/ai-models', action);
  assert.equal(to('something_else', 'x'), null);
});

test('the paying plans read by type, and trials as a share converted', () => {
  assert.equal(
    payingWords([
      { name: 'Teacher Pro', count: 12 },
      { name: 'School', count: 0 },
      { name: 'Department', count: 3 },
    ]),
    '12 Teacher Pro · 3 Department'
  );
  assert.equal(payingWords([{ name: 'Teacher Pro', count: 1830 }]), '1,830 Teacher Pro');
  assert.equal(payingWords([]), 'None yet');
  assert.equal(payingWords(undefined), 'None yet');
  assert.equal(conversionWords(48, 5), '10% of those started');
  assert.equal(conversionWords(3, 1), '33% of those started');
  assert.equal(conversionWords(0, 0), 'No trials started');
});

test('a row of "AI cost against revenue": pounds for revenue, dollars for cost, a dash with no payer', () => {
  assert.deepEqual(
    economicsRow({ paying: 12, revenue_pence: 7900, ai_cost_usd: '31.4', cost_per_paying_usd: '2.6167' }),
    { paying: 12, revenue: '£79', cost: '$31.40', perPayer: '$2.62' }
  );
  assert.deepEqual(economicsRow({ paying: 0, revenue_pence: 0, ai_cost_usd: '8.2', cost_per_paying_usd: null }), {
    paying: 0,
    revenue: '—',
    cost: '$8.20',
    perPayer: '—',
  });
  assert.equal(economicsRow({ paying: 0, revenue_pence: 0, ai_cost_usd: null, cost_per_paying_usd: null }).cost, '—');
});

// ---- Phase 1.62, S9b: every AI cost, paying or not (R7; design §3.7; SOT-8) ----
const PLAN_ROWS = [
  {
    code: 'teacher_pro',
    name: 'Teacher Pro',
    paying: 3,
    revenue_pence: 2697,
    ai_cost_usd: '12.40',
    cost_per_paying_usd: '4.1333',
  },
  {
    code: 'department',
    name: 'Department',
    paying: 1,
    revenue_pence: 3325,
    ai_cost_usd: '41.20',
    cost_per_paying_usd: '41.2',
  },
  {
    code: 'school',
    name: 'School',
    paying: 2,
    revenue_pence: 24917,
    ai_cost_usd: '38.10',
    cost_per_paying_usd: '19.05',
  },
];
const MONTH = {
  by_plan: PLAN_ROWS,
  not_paying: { spaces: 1846, ai_cost_usd: '412.30' },
  other_ai_cost_usd: '18.20',
  ai_cost_total_usd: '522.20',
  payments: 'off',
};
const dollars = (row) => Math.round(Number(row.cost.slice(1)) * 100);

test('the cost table reads the paying plans, their subtotal, Not paying, other AI work and the total, in order', () => {
  const rows = costRows(MONTH);
  assert.deepEqual(
    rows.map((row) => row.name),
    [
      'Teacher Pro',
      'Department',
      'School',
      'Paying plans',
      'Not paying',
      'Parent mode and other AI work',
      'Total AI cost',
    ]
  );
  assert.deepEqual(
    rows.map((row) => row.kind),
    ['plan', 'plan', 'plan', 'subtotal', 'not_paying', 'other', 'total']
  );
  const [pro, , , subtotal, notPaying, other, total] = rows;
  assert.deepEqual([pro.paying, pro.revenue, pro.cost, pro.perPayer], ['3', '£26.97', '$12.40', '$4.13']);
  // the subtotal puts the paying count, revenue and AI cost side by side
  assert.deepEqual(
    [subtotal.paying, subtotal.revenue, subtotal.cost, subtotal.perPayer],
    ['6', '£309.39', '$91.70', '']
  );
  // Not paying: AI cost only, with who it counts under its name
  assert.equal(notPaying.note, '1,846 accounts. Trials, early access, Free, plans you gave, and ended organizations.');
  assert.deepEqual(
    [notPaying.paying, notPaying.revenue, notPaying.cost, notPaying.perPayer],
    ['—', '—', '$412.30', '—']
  );
  assert.deepEqual([other.paying, other.revenue, other.cost], ['—', '—', '$18.20']);
  assert.deepEqual([total.paying, total.revenue, total.cost, total.perPayer], ['', '', '$522.20', '']);
  // the three rows above the total add up to it
  assert.equal(dollars(subtotal) + dollars(notPaying) + dollars(other), dollars(total));
});

test('with no paying plans "No paying plans yet." stands in for their rows and the subtotal; the rest still shows', () => {
  const before = {
    by_plan: [],
    not_paying: { spaces: 1, ai_cost_usd: '0.5' },
    other_ai_cost_usd: '0',
    ai_cost_total_usd: '0.5',
  };
  const rows = costRows(before);
  assert.deepEqual(
    rows.map((row) => row.name),
    ['No paying plans yet.', 'Not paying', 'Total AI cost']
  );
  assert.equal(rows[0].kind, 'none');
  assert.equal(rows[1].note, '1 account. Trials, early access, Free, plans you gave, and ended organizations.');
  assert.equal(rows[2].cost, '$0.50');
});

test('Parent mode and other AI work is left out at $0, and an older answer shows only what it has', () => {
  const names = (data) => costRows(data).map((row) => row.name);
  assert.equal(names({ ...MONTH, other_ai_cost_usd: '0.00' }).includes('Parent mode and other AI work'), false);
  assert.equal(names({ ...MONTH, other_ai_cost_usd: null }).includes('Parent mode and other AI work'), false);
  assert.deepEqual(names({ by_plan: PLAN_ROWS }), ['Teacher Pro', 'Department', 'School', 'Paying plans']);
  assert.deepEqual(names({}), ['No paying plans yet.']);
  assert.equal(notPayingWords(0), '0 accounts. Trials, early access, Free, plans you gave, and ended organizations.');
  assert.equal(notPayingWords(undefined), '');
  assert.equal(
    COST_CAPTION,
    'Every AI cost this month, paying or not. Revenue is in pounds; AI cost is an estimate in US dollars.'
  );
});
