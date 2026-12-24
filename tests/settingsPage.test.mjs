// The Settings page's rules and the service's reading of the plan (Phase 1.53, S5.1; design §3.1 to §3.3, SOT-20.1 and
// SOT-21.7): which sections show before and after launch, the menu's plan line, the support link, UK dates, and how
// GET /api/plans/me is read: nothing about plans before launch, and no buying unless payments say so.
// Area: settings
import test from 'node:test';
import assert from 'node:assert/strict';
import { bundleOf } from './plansBundle.mjs';

const r = await bundleOf(`export * from './src/areas/settings/sections.js';
export * from './src/areas/settings/planLine.js';
export * from './src/areas/settings/contact.js';
export * from './src/areas/settings/dates.js';
export { readPlanMe, readNotice, readAllowance } from './src/services/plansService.js';`);

const NOW = Date.parse('2026-11-24T12:00:00Z');

test('before launch Account, Appearance and Switch to parent show in Personal, and the school adds Organisation', () => {
  assert.deepEqual(r.visibleSections({ launched: false, inOrganisation: false }), ['account', 'appearance', 'switch']);
  assert.deepEqual(r.visibleSections({ launched: false, inOrganisation: true }), [
    'account',
    'appearance',
    'switch',
    'organisation',
  ]);
});

test('after launch Personal has Plan and billing and Usage; the school has the plan once, in Organisation', () => {
  assert.deepEqual(r.visibleSections({ launched: true, inOrganisation: false }), [
    'account',
    'plan',
    'usage',
    'appearance',
    'switch',
  ]);
  assert.deepEqual(r.visibleSections({ launched: true, inOrganisation: true }), [
    'account',
    'usage',
    'appearance',
    'switch',
    'organisation',
  ]);
});

test('a section address names a section only if the teacher has it', () => {
  const visible = r.visibleSections({ launched: false, inOrganisation: false });
  assert.equal(r.sectionFor('account', visible), 'account');
  assert.equal(r.sectionFor('plan', visible), null);
  assert.equal(r.sectionFor('organisation', visible), null);
  assert.equal(r.sectionFor(undefined, visible), null);
  assert.equal(r.sectionPath('usage'), '/settings/usage');
});

const me = (plan, rest = {}) => r.readPlanMe({ plan, ...rest });

test('the menu line says the plan in the words of design §3.1', () => {
  assert.equal(
    r.planLine(me({ name: 'Teacher Pro', status: 'trial' }, { trial_days_left: 23 })),
    'Free trial · 23 days left'
  );
  assert.equal(
    r.planLine(me({ name: 'Teacher Pro', status: 'trial' }, { trial_days_left: 1 })),
    'Free trial · 1 day left'
  );
  assert.equal(
    r.planLine(me({ name: 'Teacher Pro', status: 'trial' }, { trial_days_left: 0 })),
    'Free trial · ends today'
  );
  assert.equal(
    r.planLine(me({ name: 'Teacher Pro', status: 'early_access' }, { early_access_until: '2027-08-31T22:59:59Z' })),
    'Early access · free until 31 Aug 2027'
  );
  assert.equal(r.planLine(me({ name: 'Teacher Free', status: 'free' })), 'Teacher Free');
  assert.equal(r.planLine(me({ name: 'Teacher Pro', status: 'active' })), 'Teacher Pro');
  assert.equal(r.planLine(me({ name: 'School', status: 'active' }), { organisation: true }), 'School plan');
  assert.equal(r.planLine(me({ name: 'School', status: 'ended' }), { organisation: true }), 'Plan ended');
});

test('the menu line is nothing before launch', () => {
  assert.equal(r.planLine(r.readPlanMe({ launched: false })), null);
  assert.equal(r.planLine(r.readPlanMe(undefined)), null);
  assert.equal(r.planLine(null), null);
});

test("an organisation's line on Settings says the member has a seat", () => {
  assert.equal(r.orgSeatLine(me({ name: 'School', status: 'active' })), 'School plan · you have a seat');
  assert.equal(r.orgSeatLine(me({ name: 'Department', status: 'trial' })), 'Free trial · you have a seat');
  assert.equal(r.orgSeatLine(me({ name: 'School', status: 'ended' })), 'Plan ended');
  assert.equal(r.orgSeatLine(r.readPlanMe({ launched: false })), null);
});

test('the support link is an email or an https address, and nothing else', () => {
  assert.equal(r.contactHref('mailto:help@mysmartteach.com'), 'mailto:help@mysmartteach.com');
  assert.equal(r.contactHref(' https://mysmartteach.com/contact '), 'https://mysmartteach.com/contact');
  assert.equal(r.contactHref('help@mysmartteach.com'), 'mailto:help@mysmartteach.com');
  assert.equal(r.contactHref('http://insecure.example'), '');
  assert.equal(r.contactHref('javascript:alert(1)'), '');
  assert.equal(r.contactHref(''), '');
  assert.equal(r.contactHref(null), '');
});

test('dates are in UK time, with the year only when it is not this one', () => {
  assert.equal(r.ukDate('2026-12-17T23:59:59Z', NOW), '17 Dec');
  assert.equal(r.ukDate('2027-08-31T22:59:59Z', NOW), '31 Aug 2027'); // the end of 31 Aug in BST
  assert.equal(r.ukDate('2026-12-01T00:00:00Z', NOW), '1 Dec');
  assert.equal(r.ukDate('soon', NOW), '');
  assert.equal(r.ukDate(null, NOW), '');
  assert.equal(r.ukDateYear('2026-12-17T12:00:00Z'), '17 Dec 2026');
  assert.equal(r.monthName('2026-11'), 'November 2026');
  assert.equal(r.dayName('2026-11-03'), '3 Nov');
  assert.equal(r.daysUntil('2026-12-17T12:00:00Z', NOW), 23);
  assert.equal(r.daysUntil('2026-11-20T12:00:00Z', NOW), 0);
});

test('GET /api/plans/me before launch says nothing about plans', () => {
  assert.deepEqual(r.readPlanMe({ launched: false }), { launched: false, contact: null });
  assert.deepEqual(r.readPlanMe({ launched: false, contact: 'mailto:a@b.co' }), {
    launched: false,
    contact: 'mailto:a@b.co',
  });
  assert.equal(r.readPlanMe(null).launched, false);
  assert.equal(r.readPlanMe({}).launched, false); // no plan: nothing to show
});

test('payments are off unless the server says test or live, so no buy button can show by mistake', () => {
  assert.equal(me({ name: 'Teacher Free', status: 'free' }).payments, 'off');
  assert.equal(me({ name: 'Teacher Free', status: 'free' }, { payments: 'enabled' }).payments, 'off');
  assert.equal(me({ name: 'Teacher Free', status: 'free' }, { payments: 'test' }).payments, 'test');
  assert.equal(me({ name: 'Teacher Free', status: 'free' }, { payments: 'live' }).payments, 'live');
});

test('allowances, grants and held units are read into one shape', () => {
  const read = me(
    { name: 'Teacher Free', status: 'free' },
    {
      allowances: [
        { unit: 'script', period: 'month', limit: 10, used: 4, resets_at: '2026-12-01T00:00:00Z' },
        { unit: 'script', period: 'month', limit: 300, used: 312, soft: true, ceiling: 400 },
        { unit: 'other', period: 'day', limit: 30, used: 12 },
      ],
      grants: [
        { unit: 'script', kind: 'first_class_set', left: 12, total: 30 },
        { unit: 'script', left: 50, expires_at: '2026-12-31T23:59:59Z' },
      ],
      held: [{ unit: 'script', quantity: 10 }],
    }
  );
  assert.equal(read.allowances[0].left, 6); // worked out when the server sends none
  assert.equal(read.allowances[0].held, 10);
  assert.equal(read.allowances[1].soft, true);
  assert.equal(read.allowances[1].ceiling, 400);
  assert.equal(read.allowances[2].period, 'day');
  assert.equal(read.allowances[2].held, 0);
  assert.deepEqual(read.grants[0], { unit: 'script', kind: 'first_class_set', left: 12, total: 30, expiresAt: null });
  assert.equal(read.grants[1].kind, 'extra');
});

test('notices are read with their button and whether they can be dismissed', () => {
  const notice = r.readNotice({
    id: 7,
    kind: 'usage_80',
    severity: 'warn',
    body: "You've used 80%.",
    action: { label: 'See usage', href: '/settings/usage' },
  });
  assert.deepEqual(notice, {
    id: '7',
    kind: 'usage_80',
    severity: 'warning',
    title: null,
    body: "You've used 80%.",
    action: { label: 'See usage', href: '/settings/usage' },
    dismissible: true,
  });
  assert.equal(
    r.readNotice({ id: 'x', kind: 'payment_failed', dismissible: false, severity: 'critical' }).dismissible,
    false
  );
  assert.equal(r.readNotice({ id: 'x', severity: 'critical' }).severity, 'error');
  assert.equal(r.readNotice({ id: 'x' }).action, null);
});

test("the owner's pages-per-script setting is read when the server sends it", () => {
  assert.equal(me({ name: 'Teacher Free', status: 'free' }, { pages_per_script: 5 }).pagesPerScript, 5);
  assert.equal(me({ name: 'Teacher Free', status: 'free' }).pagesPerScript, null);
});
