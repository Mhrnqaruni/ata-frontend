// The plan card's states (Phase 1.53, S5.2; design §3.4 and §3.11 with design §0 and S12): the words and buttons of each
// state, and that with payments off no state has a buy, change or cancel button, only the ways to the plans page (1.67).
// Area: settings
import test from 'node:test';
import assert from 'node:assert/strict';
import { bundleOf } from './plansBundle.mjs';

const r = await bundleOf(`export * from './src/areas/settings/planCard.js';
export { readPlanMe } from './src/services/plansService.js';`);

const NOW = Date.parse('2026-11-24T12:00:00Z');
const me = (plan, rest = {}) => r.readPlanMe({ plan, payments: 'live', ...rest });
const off = (plan, rest = {}) => r.readPlanMe({ plan, ...rest });
const ids = (card) => card.actions.map((action) => action.id);
// Phase 1.67 (SOT-7.1, design §3.3): every card ends with See plans, and Use a voucher unless the plan is paid
const WAYS = ['seePlans', 'voucher'];
const PRO = { name: 'Teacher Pro', code: 'teacher_pro' };

test('money is pounds and pence, and whole pounds can drop the .00', () => {
  assert.equal(r.money(7900), '£79.00');
  assert.equal(r.money(899), '£8.99');
  assert.equal(r.money(149500, { trim: true }), '£1,495');
  assert.equal(r.money(174550, { trim: true }), '£1,745.50');
  assert.equal(r.shortName('Teacher Pro'), 'Pro');
});

test('a Pro trial says the days left and what happens after, and nothing is charged', () => {
  const plan = { ...PRO, status: 'trial', period_end: '2026-12-17T23:59:59Z' };
  const card = r.personalCard(me(plan, { trial_days_left: 23 }), NOW);
  assert.equal(card.title, 'Teacher Pro');
  assert.deepEqual(card.chip, { label: 'Free trial', tone: 'accent' });
  assert.deepEqual(card.lines, ['23 days left · ends 17 Dec', "Then you'll move to Teacher Free. Nothing is charged."]);
  assert.equal(r.personalCard(me(plan, { trial_days_left: 1 }), NOW).lines[0], '1 day left · ends 17 Dec');
  assert.equal(r.personalCard(me(plan, { trial_days_left: 0 }), NOW).lines[0], 'Ends today');
});

test('early access says it is free until 31 Aug 2027 and never charged', () => {
  const plan = { ...PRO, status: 'early_access' };
  const card = r.personalCard(me(plan, { early_access_until: '2027-08-31T22:59:59Z' }), NOW);
  assert.deepEqual(card.chip, { label: 'Early access', tone: 'accent' });
  assert.deepEqual(card.lines, ['Free until 31 Aug 2027. Nothing is charged automatically.']);
});

test('Teacher Free has no chip and says when its allowances reset', () => {
  const allowances = [{ unit: 'script', period: 'month', limit: 10, used: 4, resets_at: '2026-12-01T00:00:00Z' }];
  const card = r.personalCard(me({ name: 'Teacher Free', status: 'free' }, { allowances }), NOW);
  assert.equal(card.title, 'Teacher Free');
  assert.equal(card.chip, null);
  assert.deepEqual(card.lines, ['Free for good. Allowances reset on 1 Dec.']);
  assert.deepEqual(r.personalCard(me({ name: 'Teacher Free', status: 'free' }), NOW).lines, ['Free for good.']);
});

test('a paid plan shows its price and renewal, with Change plan and Cancel plan', () => {
  const yearly = {
    ...PRO,
    status: 'active',
    source: 'card',
    interval: 'year',
    price_pence: 7900,
    period_end: '2027-11-24T00:00:00Z',
  };
  const card = r.personalCard(me(yearly), NOW);
  assert.equal(card.chip, null);
  assert.deepEqual(card.lines, ['£79.00\u00a0a\u00a0year · renews 24 Nov 2027']);
  assert.deepEqual(card.actions, [
    { id: 'change', label: 'Change plan', variant: 'outlined' },
    { id: 'cancel', label: 'Cancel plan', variant: 'text' },
    { id: 'seePlans', label: 'See plans', variant: 'outlined' }, // a paid plan has no Use a voucher (QA Q90)
  ]);
  const monthly = { ...yearly, interval: 'month', price_pence: 899, period_end: '2026-12-01T00:00:00Z' };
  assert.deepEqual(r.personalCard(me(monthly), NOW).lines, ['£8.99\u00a0a\u00a0month · renews 1 Dec']);
});

test('a cancelled plan says when it ends and offers Keep Pro', () => {
  const plan = {
    ...PRO,
    status: 'active',
    source: 'card',
    cancel_at_period_end: true,
    period_end: '2026-12-31T23:59:59Z',
    cancelled_at: '2026-12-05T10:00:00Z',
  };
  const card = r.personalCard(me(plan), NOW);
  assert.deepEqual(card.chip, { label: 'Ends 31 Dec', tone: 'neutral' });
  assert.deepEqual(card.lines, ["You cancelled on 5 Dec. Then you'll move to Teacher Free."]);
  assert.deepEqual(ids(card), ['keep', 'seePlans']);
  assert.equal(card.actions[0].label, 'Keep Pro');
  const unknown = r.personalCard(me({ ...plan, cancelled_at: undefined }), NOW);
  assert.deepEqual(unknown.lines, ["You cancelled this plan. Then you'll move to Teacher Free."]);
});

test('a failing payment warns, says the amount and offers Update card', () => {
  const plan = {
    ...PRO,
    status: 'past_due',
    source: 'card',
    interval: 'month',
    price_pence: 899,
    period_end: '2026-12-01T00:00:00Z',
  };
  const card = r.personalCard(me(plan), NOW);
  assert.deepEqual(card.chip, { label: 'Payment failed', tone: 'warn' });
  assert.deepEqual(card.lines, ["We couldn't take £8.99. We'll try again for 2 weeks; update your card to keep Pro."]);
  assert.deepEqual(ids(card), ['updateCard', 'seePlans']);
  assert.equal(r.portalFlowFor('updateCard'), 'card'); // the card's own page
  assert.equal(r.portalFlowFor('change'), null); // everything else opens the portal's home
});

test('a plan given by MySmartTeach has only the ways to the plans page, with or without payments', () => {
  const plan = { ...PRO, status: 'owner_given', period_end: '2027-03-31T22:59:59Z' };
  for (const read of [me, off]) {
    const card = r.personalCard(read(plan), NOW);
    assert.deepEqual(card.chip, { label: 'From MySmartTeach', tone: 'neutral' });
    assert.deepEqual(card.lines, ['Until 31 Mar 2027.']);
    assert.deepEqual(card.actions, [
      { id: 'seePlans', label: 'See plans', variant: 'contained' },
      { id: 'voucher', label: 'Use a voucher', variant: 'outlined' },
    ]);
    assert.equal(card.note, null);
  }
  assert.deepEqual(r.personalCard(me({ ...plan, period_end: undefined }), NOW).lines, ['No end date.']);
});

test('an invoice plan has nothing to change in the app', () => {
  const plan = {
    ...PRO,
    status: 'active',
    source: 'invoice',
    interval: 'year',
    price_pence: 7900,
    period_end: '2027-11-24T00:00:00Z',
  };
  const card = r.personalCard(me(plan), NOW);
  assert.deepEqual(card.lines, ['Paid by invoice · £79.00\u00a0a\u00a0year · renews 24 Nov 2027']);
  assert.deepEqual(card.actions, [{ id: 'seePlans', label: 'See plans', variant: 'contained' }]); // paid, so no Use a voucher
});

test('with payments off no state has a buy, change or cancel button: See plans, and Use a voucher unless paid', () => {
  const states = [
    { ...PRO, status: 'trial', period_end: '2026-12-17T23:59:59Z' },
    { ...PRO, status: 'early_access' },
    { name: 'Teacher Free', status: 'free' },
    {
      ...PRO,
      status: 'active',
      source: 'card',
      interval: 'year',
      price_pence: 7900,
      period_end: '2027-11-24T00:00:00Z',
    },
    { ...PRO, status: 'active', source: 'card', cancel_at_period_end: true, period_end: '2026-12-31T23:59:59Z' },
    { ...PRO, status: 'past_due', source: 'card', price_pence: 899 },
  ];
  for (const plan of states) {
    const card = r.personalCard(off(plan, { trial_days_left: 5 }), NOW);
    const paid = ['active', 'past_due'].includes(plan.status);
    assert.deepEqual(ids(card), paid ? ['seePlans'] : WAYS, plan.status);
    assert.equal(card.actions[0].variant, 'contained', plan.status);
    assert.equal(card.note, null, plan.status); // "Paid plans aren't available yet." is gone (design §3.3)
  }
});

test('Choose a plan is next phase (S12), so no state offers it even with payments on', () => {
  for (const plan of [
    { ...PRO, status: 'trial' },
    { ...PRO, status: 'early_access' },
    { name: 'Teacher Free', status: 'free' },
  ]) {
    const card = r.personalCard(me(plan, { trial_days_left: 5 }), NOW);
    assert.deepEqual(ids(card), WAYS);
    assert.equal(card.note, null);
  }
});

test("in an organisation's space the card shows the teacher's seat, and an admin can open the organisation", () => {
  const school = off({ name: 'School', status: 'active' });
  const member = r.seatCard(school, { organisation: 'Oak Primary School', admin: false });
  assert.equal(member.title, 'School plan');
  assert.deepEqual(member.lines, [
    "Your seat in Oak Primary School. Your marking here uses the school's allowance; your Personal plan is separate.",
  ]);
  assert.deepEqual(member.actions, []);
  const admin = r.seatCard(school, { organisation: 'Oak Primary School', admin: true });
  assert.deepEqual(admin.actions, [{ id: 'openOrg', label: 'Open organisation settings', variant: 'outlined' }]);
  assert.deepEqual(
    r.seatCard(off({ name: 'Department', status: 'trial' }), { organisation: 'Oak', admin: false }).chip,
    {
      label: 'Free trial',
      tone: 'accent',
    }
  );
  assert.deepEqual(r.seatCard(off({ name: 'School', status: 'ended' }), { organisation: 'Oak', admin: false }).chip, {
    label: 'Paused',
    tone: 'bad',
  });
});

const org = (plan, rest = {}) => r.readPlanMe({ plan, payments: 'live', seats: { total: 35 }, ...rest });

test("an organisation's own card covers each state of design §3.11", () => {
  const trial = r.organisationCard(
    org({ name: 'Department', status: 'trial' }, { trial_days_left: 12, seats: { total: 5 } }),
    NOW
  );
  assert.equal(trial.title, 'Department plan'); // under the page's title, the organisation's name, so it reads as a plan
  assert.deepEqual(trial.chip, { label: 'Free trial', tone: 'accent' });
  assert.deepEqual(trial.lines, ['12 days left · 5 seats', 'Then AI work pauses here until an admin chooses a plan.']);
  assert.deepEqual(ids(trial), WAYS); // Choose a plan is next phase

  const card = org({
    name: 'School',
    status: 'active',
    source: 'card',
    interval: 'year',
    price_pence: 174500,
    period_end: '2027-09-01T00:00:00Z',
  });
  assert.equal(r.organisationCard(card, NOW).title, 'School plan');
  assert.deepEqual(r.organisationCard(card, NOW).lines, ['35 seats · renews on 1 Sep 2027 · £1,745\u00a0a\u00a0year']);
  assert.deepEqual(ids(r.organisationCard(card, NOW)), ['manage', 'seePlans']);

  const invoice = org(
    { name: 'School', status: 'active', source: 'invoice', period_end: '2027-08-01T00:00:00Z' },
    { billing: { po_number: '4471' } }
  );
  assert.deepEqual(r.organisationCard(invoice, NOW).lines, ['Paid by invoice · PO 4471 · next invoice 1 Aug 2027']);

  const cancelled = org({
    name: 'School',
    status: 'active',
    source: 'card',
    cancel_at_period_end: true,
    period_end: '2027-08-31T22:59:59Z',
  });
  const ended = r.organisationCard(cancelled, NOW);
  assert.deepEqual(ended.chip, { label: 'Ends 31 Aug 2027', tone: 'neutral' });
  assert.deepEqual(ended.lines, ['Every admin was told. Nothing is deleted.']);
  assert.deepEqual(ids(ended), ['keep', 'seePlans']);
  assert.equal(ended.actions[0].label, 'Keep plan');

  assert.equal(r.organisationCard(org({ name: '', status: 'active' }), NOW).title, 'Plan'); // no name, no "plan plan"
  const paused = r.organisationCard(org({ name: 'School', status: 'ended' }), NOW);
  assert.equal(paused.title, 'School plan');
  assert.deepEqual(paused.chip, { label: 'Paused', tone: 'bad' });
  assert.deepEqual(paused.lines, ['AI work is paused for every teacher here.']);
  // Paused (D18): Use a voucher is the way to get going, so it leads, contained (design §3.4)
  assert.deepEqual(paused.actions, [
    { id: 'voucher', label: 'Use a voucher', variant: 'contained' },
    { id: 'seePlans', label: 'See plans', variant: 'outlined' },
  ]);

  const given = r.organisationCard(
    org({ name: 'School', status: 'owner_given', period_end: '2026-12-15T23:59:59Z' }, { seats: { total: 20 } }),
    NOW
  );
  assert.deepEqual(given.chip, { label: 'From MySmartTeach', tone: 'neutral' });
  assert.deepEqual(given.lines, ['Pilot, 20 seats, until 15 Dec']);
  assert.deepEqual(ids(given), WAYS);
});

test("an organisation's card has no billing button with payments off, only See plans on a paid plan", () => {
  const plan = {
    name: 'School',
    status: 'active',
    source: 'card',
    interval: 'year',
    price_pence: 174500,
    period_end: '2027-09-01T00:00:00Z',
  };
  const card = r.organisationCard(r.readPlanMe({ plan, seats: { total: 35 } }), NOW);
  assert.deepEqual(card.actions, [{ id: 'seePlans', label: 'See plans', variant: 'contained' }]);
  assert.equal(card.note, null);
});

test('the 14-day refund window is the first 14 days of a yearly plan, and the server may say so itself', () => {
  const yearly = (end, rest = {}) =>
    r.readPlanMe({ plan: { name: 'Teacher Pro', status: 'active', interval: 'year', period_end: end, ...rest } }).plan;
  assert.equal(r.refundWindow(yearly('2027-11-24T12:00:00Z'), Date.parse('2026-11-30T12:00:00Z')), true); // 6 days in
  assert.equal(r.refundWindow(yearly('2027-11-24T12:00:00Z'), Date.parse('2026-12-08T12:00:00Z')), true); // day 14
  assert.equal(r.refundWindow(yearly('2027-11-24T12:00:00Z'), Date.parse('2026-12-09T12:00:00Z')), false); // day 15
  assert.equal(r.refundWindow(yearly('2027-11-24T12:00:00Z'), Date.parse('2027-06-01T12:00:00Z')), false);
  assert.equal(
    r.refundWindow(yearly('2027-11-24T12:00:00Z', { interval: 'month' }), Date.parse('2026-11-30T12:00:00Z')),
    false
  );
  assert.equal(r.refundWindow(yearly(undefined), Date.parse('2026-11-30T12:00:00Z')), false);
  assert.equal(
    r.refundWindow(yearly('2027-11-24T12:00:00Z', { refund_eligible: true }), Date.parse('2027-06-01T12:00:00Z')),
    true
  );
});
