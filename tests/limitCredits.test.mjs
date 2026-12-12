// The credits refusal (Phase 1.61, C3; SOT-8, design §3.7 and §5): the new fields read, the words for each reason, "Grade up to N
// papers now" with SOT-1.10's numbers, "Prepare for N students now", Upgrade only while payments are on, the space named in an
// organisation, and the footer "Close". Phase 1.62 (SOT-7): Quick paused at the hand-off says its papers are kept.
// Area: settings
import test from 'node:test';
import assert from 'node:assert/strict';
import { bundleOf } from './plansBundle.mjs';

const r = await bundleOf(`export * from './src/areas/settings/planLimit.js';
export * from './src/areas/settings/limitCopy.js';
export * from './src/areas/settings/fewerHint.js';
export { readPlanMe } from './src/services/plansService.js';
export { creditsRow } from './src/areas/settings/meters.js';`);

const NOW = Date.parse('2026-12-08T12:00:00Z');
// SOT-1.10: 5 scripts (papers of 9, 1 and 1 pages) with 22 credits left: needs 5 x 10 + 2 = 52, and 2 scripts fit.
const body = (extra = {}) => ({
  detail: 'This needs 52 credits, and you have 22 left.',
  code: 'PLAN_LIMIT',
  reason: 'month',
  unit: 'credits',
  needed: 52,
  left: 22,
  resets_at: '2027-01-01T00:00:00Z',
  soft: false,
  choices: ['fewer', 'wait'],
  admins: [],
  action_unit: 'script',
  action_cost: 10,
  fits: 2,
  ...extra,
});
const PAPERS = [3, 1, 1]; // scripts each paper makes at 4 pages a script
const view = (extra, flow = 'batch', context = {}) =>
  r.limitView(r.readPlanLimit(body(extra), { flow }), { now: NOW, papers: PAPERS, ...context });

test('the refusal reads fits, action_unit and action_cost, and a refusal without them still reads', () => {
  const limit = r.readPlanLimit(body(), { flow: 'batch' });
  assert.deepEqual(
    [limit.unit, limit.needed, limit.left, limit.fits, limit.actionUnit, limit.actionCost],
    ['credits', 52, 22, 2, 'script', 10]
  );
  const old = r.readPlanLimit({ code: 'PLAN_LIMIT', reason: 'month', unit: 'script', needed: 30, left: 10 });
  assert.deepEqual([old.fits, old.actionUnit, old.actionCost], [null, null, null]);
});

test("a Quick record that stopped at the hand-off carries the refusal's fields", () => {
  const limit = r.limitFromRecord({
    id: 'q1',
    revision: 1,
    status: 'needs_input',
    error: 'Not enough credits.',
    result: {
      kind: 'plan_limit',
      reason: 'month',
      unit: 'credits',
      needed: 302,
      left: 120,
      fits: 11,
      action_unit: 'script',
      action_cost: 10,
    },
  });
  assert.deepEqual(
    [limit.unit, limit.needed, limit.left, limit.fits, limit.actionUnit, limit.flow],
    ['credits', 302, 120, 11, 'script', 'handoff']
  );
});

test('Quick paused at the hand-off says its papers are kept, and no other flow does (Phase 1.62, SOT-7)', () => {
  const kept = 'Your papers are kept. Quick carries on from here when you have enough credits.';
  const limit = r.limitFromRecord({
    id: 'q1',
    revision: 1,
    status: 'needs_input',
    error: 'Not enough credits.',
    result: {
      kind: 'plan_limit',
      reason: 'month',
      unit: 'credits',
      needed: 302,
      left: 120,
      fits: 11,
      action_unit: 'script',
      action_cost: 10,
      resets_at: '2027-01-01T00:00:00Z',
    },
  });
  const v = r.limitView(limit, { now: NOW });
  assert.equal(v.main, 'This needs 302 credits. You have 120 left.'); // exact: the hand-off knows the count
  assert.equal(v.sub, kept);
  for (const flow of ['batch', 'quick', 'manual', 'prepare_all', null]) {
    assert.notEqual(view({}, flow).sub, kept);
  }
  assert.equal(view({ unit: 'script' }, 'handoff').sub, null); // credits off: the dialog speaks of scripts, as today
});

test('a month refusal in credits: the title, the main line, when credits come back, and the footer Close', () => {
  const v = view();
  assert.equal(v.title, 'Not enough credits');
  assert.equal(v.main, 'This needs 52 credits. You have 22 left.');
  assert.deepEqual(v.back, { text: 'Your credits renew on 1 January.', link: null });
  assert.equal(v.sub, 'Nothing was uploaded; your choices are kept until you leave this page.');
  assert.deepEqual(v.footer, { id: 'close', label: 'Close' }); // not "Wait until 1 January"
});

test('in an organisation the main line names the space', () => {
  const v = view({}, 'batch', { orgName: 'Oak Hill Academy' });
  assert.equal(v.main, 'This needs 52 credits. You have 22 credits left in Oak Hill Academy.');
});

test('"Grade up to N papers now" counts whole papers, smallest first: SOT-1.10 gives 2', () => {
  assert.equal(r.papersThatFit([3, 1, 1], 2), 2);
  assert.equal(r.papersThatFit([3, 1, 1], 1), 1);
  assert.equal(r.papersThatFit([3, 1, 1], 5), 3);
  assert.equal(r.papersThatFit([3, 1, 1], 0), 0);
  assert.equal(r.papersThatFit([3, 2], 1), 0); // no whole paper fits
  assert.equal(r.papersThatFit([], 4), 0);
  const v = view();
  assert.deepEqual(v.rows[0], {
    id: 'fewer',
    title: 'Grade up to 2 papers now',
    line: 'Remove papers until they fit, then start grading',
  });
});

test('the offer is only for a batch upload, and only when at least one whole paper fits', () => {
  assert.equal(view({ fits: 1, left: 12 }, 'batch', { papers: [3, 2] }).rows.length, 0); // 3 and 2 scripts: neither fits in 1
  assert.equal(view({ fits: 0, left: 1 }).rows.length, 0);
  assert.equal(view({ choices: ['wait'] }).rows.length, 0); // the server didn't offer it
  assert.equal(view({}, 'quick').rows.length, 0);
  assert.equal(view({}, 'manual').rows.length, 0);
  assert.equal(view({ fits: 1 }, 'batch', { papers: [1] }).rows[0].title, 'Grade up to 1 paper now');
});

test('a whole class\'s feedback offers "Prepare for N students now", with N = fits', () => {
  const v = view(
    { unit: 'credits', action_unit: 'feedback_document', action_cost: 15, needed: 300, left: 310, fits: 20 },
    'prepare_all',
    { canPrepare: true }
  );
  assert.deepEqual(v.rows[0], {
    id: 'fewer',
    title: 'Prepare for 20 students now',
    line: "The first 20 waiting students, in this list's order",
  });
  assert.equal(view({ action_unit: 'feedback_document', fits: 0 }, 'prepare_all', { canPrepare: true }).rows.length, 0);
  assert.equal(view({ action_unit: 'feedback_document', fits: 20 }, 'prepare_all').rows.length, 0); // a page that can't prepare fewer offers no button
  assert.equal(view({ action_unit: 'feedback_document', fits: 20 }, 'batch').rows.length, 0); // never anywhere else
  assert.equal(v.sub, null); // nothing about uploads: feedback for a class uploads nothing
});

test('Upgrade shows only while payments are test or live; otherwise Contact us', () => {
  const choices = ['fewer', 'upgrade', 'wait'];
  const rowsFor = (payments) =>
    view({ choices }, 'batch', { payments, contact: 'mailto:help@mysmartteach.com' }).rows.map((row) => row.id);
  assert.deepEqual(rowsFor('off'), ['fewer', 'contact']);
  assert.deepEqual(rowsFor('test'), ['fewer', 'upgrade']);
  assert.deepEqual(rowsFor('live'), ['fewer', 'upgrade']);
  const contact = view({ choices }, 'batch', { payments: 'off', contact: 'mailto:help@mysmartteach.com' }).rows.at(-1);
  assert.deepEqual(contact, { id: 'contact', title: 'Contact us', line: 'Ask the MySmartTeach team for more credits' });
  assert.equal(
    view({ choices }, 'batch', { payments: 'off' }).rows.some((row) => row.id === 'contact'),
    false
  ); // no contact link, no row
});

test("a Personal trial: the trial's end and what follows, from the credits row", () => {
  const me = r.readPlanMe({
    launched: true,
    plan: { name: 'Teacher Trial', status: 'trial' },
    credits_on: true,
    allowances: [
      {
        unit: 'credits',
        period: 'total',
        limit: 2000,
        used: 2000,
        left: 0,
        ends_at: '2027-01-07T00:00:00Z',
        after: { plan: 'Teacher Free', limit: 500, period: 'month' },
      },
    ],
  });
  const v = view({ reason: 'total', resets_at: null, needed: 12, left: 0 }, 'batch', { credits: r.creditsRow(me) });
  assert.equal(
    v.back.text,
    "You've used your trial's 2,000 credits. Your trial ends on 6 January. Then you get 500 credits a month on Teacher Free."
  );
  assert.deepEqual(v.footer, { id: 'close', label: 'Close' });
});

test("an organisation: a member is told to ask an admin; in its trial the trial's words stand, to a member and to an admin", () => {
  const member = view({ choices: ['ask_admin', 'wait'], admins: ['Priya Sample'] }, 'batch', {
    orgName: 'Oak Hill Academy',
    you: 'Sam',
  });
  assert.equal(member.adminLine, 'Ask an admin (Priya Sample) for more.');
  assert.equal(member.rows.length, 0); // nothing a member can do but ask
  const me = r.readPlanMe({
    launched: true,
    plan: { name: 'Organisation trial', status: 'trial' },
    credits_on: true,
    allowances: [
      {
        unit: 'credits',
        period: 'total',
        limit: 5000,
        used: 5000,
        left: 0,
        ends_at: '2027-01-07T00:00:00Z',
        after: null,
      },
    ],
  });
  const trial = { reason: 'total', resets_at: null, left: 0 };
  const forMember = view({ ...trial, choices: ['ask_admin'], admins: ['Priya Sample'] }, 'batch', {
    orgName: 'Oak Primary School',
    you: 'Sam',
    credits: r.creditsRow(me),
  });
  assert.equal(
    forMember.back.text,
    "Your organisation's trial ends on 6 January. Ask an admin (Priya Sample) about what comes next."
  );
  assert.equal(forMember.adminLine, null); // the trial's words already say it
  const forAdmin = view({ ...trial, choices: ['wait'], admins: ['Sam'] }, 'batch', {
    orgName: 'Oak Primary School',
    you: 'Sam',
    credits: r.creditsRow(me),
  });
  assert.deepEqual(forAdmin.back, {
    text: 'After 6 January, AI work in Oak Primary School pauses until it has a plan. ',
    link: 'Contact us',
  });
});

test("with credits off the dialog is today's, and the footer still waits", () => {
  const v = r.limitView(
    r.readPlanLimit(
      {
        code: 'PLAN_LIMIT',
        reason: 'month',
        unit: 'script',
        needed: 30,
        left: 10,
        resets_at: '2026-12-31T00:00:00Z',
        choices: ['fewer', 'wait'],
        admins: [],
        fits: 10,
        action_unit: 'script',
        action_cost: 1,
      },
      { flow: 'batch' }
    ),
    { now: NOW, papers: [3, 3, 3, 3, 3, 3, 3, 3, 3, 3] }
  );
  assert.equal(v.title, 'Not enough scripts left');
  assert.equal(v.back, null);
  assert.equal(v.footer.id, 'wait');
  assert.equal(v.rows[0].title, 'Grade up to 3 papers now'); // the whole-paper count applies with credits off too
});
