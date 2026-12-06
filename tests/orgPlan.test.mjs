// The organisation page's seats, billing card and member usage (Phase 1.53, S5.4; design §3.11 with design §0, SOT-7 and SOT-20.8):
// the seat counts and bar, an invite that holds a seat, which billing rows show with payments on and off, and each member's
// scripts this month.
// Area: organizations
import test from 'node:test';
import assert from 'node:assert/strict';
import { bundleOf } from './plansBundle.mjs';

const r = await bundleOf(`export * from './src/areas/organizations/seats.js';
export * from './src/areas/organizations/orgBilling.js';
export { inviteChip } from './src/areas/organizations/orgRules.js';
export { INVITE_SEATS, MEMBER_USAGE, SEATS, ORG_BILLING } from './src/areas/organizations/planWords.js';
export { readPlanMe, readOrgUsage } from './src/services/plansService.js';`);

const NOW = Date.parse('2026-11-24T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;
const invite = (state, days = 5) => ({ state, expiresAt: new Date(NOW + days * DAY).toISOString() });

test('seats in use are the joined members plus the invitations still waiting', () => {
  const invites = [
    invite('waiting'),
    invite('waiting', 1),
    invite('waiting', -1),
    invite('used'),
    invite('cancelled'),
    invite('expired'),
  ];
  assert.equal(r.waitingInvites(invites, NOW), 2); // an expired or ended invite holds no seat
  assert.equal(r.waitingInvites([], NOW), 0);
  assert.equal(r.waitingInvites(undefined, NOW), 0);
});

test('the counts say when no seat is free, and when the plan can take no more', () => {
  assert.deepEqual(r.seatCounts({ total: 5, joined: 4, invited: 1 }), {
    total: 5,
    joined: 4,
    invited: 1,
    free: 0,
    used: 5,
    full: true,
    atMax: false,
  });
  assert.deepEqual(r.seatCounts({ total: 35, joined: 33, invited: 1 }).free, 1);
  assert.equal(r.seatCounts({ total: 35, joined: 33, invited: 1 }).full, false);
  const full = (planCode, total, max) => r.seatCounts({ total, max, planCode, joined: total, invited: 0 });
  assert.equal(full('school', 40, 40).atMax, true);
  assert.equal(r.seatCounts({ total: 30, max: 40, planCode: 'school', joined: 30, invited: 0 }).atMax, false);
  // Only School has a custom plan beyond it: a full Department, or a launch trial over its five seats, says "talk to us".
  assert.equal(full('department', 5, 5).atMax, false);
  assert.equal(full('department', 8, 5).atMax, false);
  assert.equal(full(null, 40, 40).atMax, false);
  assert.equal(r.seatCounts({ total: 5, joined: 6, invited: 0 }).free, 0); // never a negative
  assert.equal(r.seatCounts({ total: 5, joined: 6, invited: 0 }).full, true);
});

test('the bar splits the seats into joined and invited, and never runs past the end', () => {
  assert.deepEqual(r.seatBar(r.seatCounts({ total: 5, joined: 4, invited: 1 })), { joined: 80, invited: 20 });
  assert.deepEqual(r.seatBar(r.seatCounts({ total: 10, joined: 0, invited: 0 })), { joined: 0, invited: 0 });
  const over = r.seatBar(r.seatCounts({ total: 5, joined: 4, invited: 3 }));
  assert.equal(over.joined + over.invited <= 100, true);
  assert.deepEqual(r.seatBar({ total: 0, joined: 0, invited: 0 }), { joined: 0, invited: 0 });
});

test("the words of the meter are the design's", () => {
  assert.equal(r.SEATS.used(5, 5), '5 of 5 seats used');
  assert.equal(`${r.SEATS.joined(4)} · ${r.SEATS.invited(1)} · ${r.SEATS.free(0)}`, 'Joined 4 · Invited 1 · Free 0');
  assert.equal(r.SEATS.full, 'All seats are in use');
  assert.equal(r.SEATS.talkBefore + r.SEATS.talk + r.SEATS.end, 'To add seats or change plan, talk to us.');
  assert.equal(r.INVITE_SEATS.copyAll(2), 'Copy both links');
  assert.equal(r.INVITE_SEATS.copyAll(3), 'Copy all 3 links');
  assert.equal(
    r.SEATS.customBefore + r.SEATS.custom + r.SEATS.end,
    'For more teachers, talk to us about a custom plan.'
  );
});

test('a waiting invite holds a seat once plans have launched, and says when it expires', () => {
  const waiting = invite('waiting', 7);
  assert.deepEqual(r.inviteChip(waiting, NOW, { seats: true }), {
    label: 'Holds a seat · expires 1 Dec',
    color: 'primary',
  });
  assert.equal(r.inviteChip(waiting, NOW).label, 'Waiting · 7 days left'); // before launch it is as it was
  assert.equal(r.inviteChip({ ...invite('waiting', -1), state: 'waiting' }, NOW, { seats: true }).label, 'Expired');
  assert.equal(r.inviteChip(invite('cancelled'), NOW, { seats: true }).label, 'Cancelled');
});

const paid = (plan, rest = {}) => r.readPlanMe({ plan, ...rest });
const card = {
  name: 'School',
  status: 'active',
  source: 'card',
  interval: 'year',
  price_pence: 174500,
  period_end: '2027-09-01T00:00:00Z',
};
const visa = { brand: 'Visa', last4: '4242', exp_month: 8, exp_year: 2028 };
const ids = (view) => view.rows.map((row) => row.id);

test("the billing card of a card plan shows Stripe's rows and the details in MST once payments are on", () => {
  const view = r.billingView(
    paid(card, { payments: 'live', card: visa, billing: { contact_email: 'bursar@oak.sch.uk', po_number: '4471' } })
  );
  assert.deepEqual(ids(view), ['payment', 'receipts', 'contact', 'po', 'vat']);
  assert.equal(view.rows[0].value, 'Visa •••• 4242 · expires 08/28');
  assert.equal(view.rows[0].flow, 'card');
  assert.equal(view.rows[1].flow, null); // the portal's home
  assert.deepEqual(
    view.rows.slice(2).map((row) => [row.value, row.edit]),
    [
      ['bursar@oak.sch.uk', true],
      ['4471', true],
      ['Not set', true],
    ]
  );
  assert.equal(view.rows[2].help, "Gets invoices and payment notices. Doesn't need a seat.");
  assert.equal(view.cancel, true);
});

test('with payments off the billing card shows only what exists, with no buttons', () => {
  const view = r.billingView(paid(card, { card: visa, billing: { contact_email: 'bursar@oak.sch.uk' } }));
  assert.deepEqual(ids(view), ['payment', 'contact']);
  assert.ok(view.rows.every((row) => row.flow === undefined && !row.edit));
  assert.equal(view.cancel, false);
  assert.deepEqual(
    r.billingView(paid(card)).rows.map((row) => row.id),
    []
  ); // no card on file, no details: nothing to show
});

test('an invoice plan shows its terms and the PO, and only the owner can change the plan', () => {
  const invoice = { name: 'School', status: 'active', source: 'invoice', period_end: '2027-08-01T00:00:00Z' };
  const view = r.billingView(paid(invoice, { billing: { contact_email: 'bursar@oak.sch.uk', po_number: '4471' } }));
  assert.deepEqual(ids(view), ['payment', 'contact', 'po']);
  assert.equal(view.rows[0].value, 'Invoice · 30 days');
  assert.equal(view.cancel, false);
  const live = r.billingView(paid(invoice, { payments: 'live' }));
  assert.deepEqual(ids(live), ['payment', 'contact', 'po', 'vat']); // editable now, and no Stripe rows
  assert.equal(live.rows[0].flow, undefined);
});

test('a plan that is not paid has no billing card, and Cancel plan only shows for an active card plan', () => {
  assert.deepEqual(
    r.billingView(paid({ name: 'Department', status: 'trial', source: 'none' }, { payments: 'live' })).rows,
    []
  );
  assert.deepEqual(
    r.billingView(paid({ name: 'School', status: 'owner_given', source: 'owner' }, { payments: 'live' })).rows,
    []
  );
  assert.equal(
    r.billingView(paid({ ...card, cancel_at_period_end: true }, { payments: 'live', card: visa })).cancel,
    false
  );
  assert.equal(r.billingView(paid({ ...card, status: 'past_due' }, { payments: 'live', card: visa })).cancel, false);
});

test('deleting says the plan will not renew only for a plan paid by card', () => {
  assert.equal(r.paidByCard(paid(card)), true);
  assert.equal(r.paidByCard(paid({ ...card, status: 'past_due' })), true);
  assert.equal(r.paidByCard(paid({ ...card, source: 'invoice' })), false);
  assert.equal(r.paidByCard(paid({ name: 'Department', status: 'trial', source: 'none' })), false);
  assert.equal(r.paidByCard(r.readPlanMe({ launched: false })), false);
  assert.equal(r.paidByCard(null), false);
});

test("the billing details are read from the plan and a member's use from the usage", () => {
  const read = paid(card, { billing: { contact_email: 'bursar@oak.sch.uk', po_number: '4471', vat_number: 'GB123' } });
  assert.deepEqual(read.billing, { contactEmail: 'bursar@oak.sch.uk', po: '4471', vat: 'GB123' });
  assert.equal(paid(card).billing, null);
  assert.equal(r.MEMBER_USAGE.of(300), 'of 300'); // the stat's note, under the number
  assert.equal(r.MEMBER_USAGE.label, 'Scripts this month');
  const usage = r.readOrgUsage({
    month: '2026-11',
    members: [
      {
        user_id: 'u1',
        name: 'Sam',
        status: 'active',
        units: { script: 128 },
        limits: { script: 300, assessment: null },
      },
    ],
  });
  assert.equal(usage.members[0].limits.script, 300);
  assert.equal(usage.members[0].limits.assessment, null); // no limit stays no limit
  assert.equal(usage.members[0].former, false);
});

test("the teacher's card reads its brand in words: the provider's code, an unusual one, an unknown one and none (#342e)", () => {
  const brandOf = (row) => paid(card, { card: { last4: '4242', ...row } }).card.brand;
  assert.equal(brandOf({ brand: 'visa' }), 'Visa');
  assert.equal(brandOf({ brand: 'amex' }), 'American Express');
  assert.equal(brandOf({ brand: 'eftpos_au' }), 'EFTPOS Australia');
  assert.equal(brandOf({ brand: 'unknown' }), 'Card');
  assert.equal(brandOf({}), 'Card');
});
