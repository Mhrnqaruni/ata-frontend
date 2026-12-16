// The ways to the plans page from the limit dialog and the plan cards (Phase 1.67, S4.3; SOT-7.1, design §3.3 to §3.5):
// "See plans" just before "Contact us" while payments are off, never for an organisation's member, and where each goes.
// Area: settings
import test from 'node:test';
import assert from 'node:assert/strict';
import { bundleOf } from './plansBundle.mjs';

const r = await bundleOf(`export * from './src/areas/settings/limitPlans.js';
export { plansPathFor } from './src/areas/settings/planCard.js';`);

const CONTACT = { id: 'contact', title: 'Contact us', line: 'x' };
const FEWER = { id: 'fewer', title: 'Grade 3 now', line: 'y' };
const view = (rows) => ({ title: 'Not enough credits', rows });
const ids = (v) => v.rows.map((row) => row.id);

test('"See plans", "Compare plans, or use a voucher", comes just before Contact us, or last without it', () => {
  assert.deepEqual(r.PLANS_ROW, { id: 'plans', title: 'See plans', line: 'Compare plans, or use a voucher' });
  assert.deepEqual(ids(r.withPlansRow(view([CONTACT]))), ['plans', 'contact']);
  assert.deepEqual(ids(r.withPlansRow(view([FEWER, CONTACT]))), ['fewer', 'plans', 'contact']);
  assert.deepEqual(ids(r.withPlansRow(view([]))), ['plans']);
  assert.equal(r.withPlansRow(view([CONTACT])).title, 'Not enough credits');
});

test('not while payments are on, where Upgrade is the way, and never for a member, who asks an admin', () => {
  for (const payments of ['test', 'live'])
    assert.deepEqual(ids(r.withPlansRow(view([CONTACT]), { payments })), ['contact']);
  assert.deepEqual(ids(r.withPlansRow(view([]), { member: true })), []);
  assert.deepEqual(ids(r.withPlansRow(view([]), { payments: 'off', member: false })), ['plans']);
});

test('See plans opens /plans, and Use a voucher the box; other actions keep their own way', () => {
  assert.equal(r.plansPathFor('seePlans'), '/plans');
  assert.equal(r.plansPathFor('voucher'), '/plans#voucher');
  assert.equal(r.plansPathFor('manage'), null);
  assert.equal(r.plansPathFor('openOrg'), null);
});
