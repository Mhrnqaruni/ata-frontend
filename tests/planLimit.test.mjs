// The one plan refusal in the browser (Phase 1.53, S5.3; SOT-20.2, design §3.8 with design §0): the 402 PLAN_LIMIT body is
// read and marked once, the dialog's words are right for each reason and unit, only the choices that apply show, and the
// assistant's marked reply and a Quick preparation stopped at the handoff become the same refusal.
// Area: settings
import test from 'node:test';
import assert from 'node:assert/strict';
import { bundleOf } from './plansBundle.mjs';

const r = await bundleOf(`export * from './src/areas/settings/planLimit.js';
export * from './src/areas/settings/limitCopy.js';
export * from './src/areas/settings/fewerHint.js';`);

const NOW = Date.parse('2026-11-24T12:00:00Z');
// The real body from the server (lane L2).
const body = (extra = {}) => ({
  detail: 'This needs 30 scripts.',
  code: 'PLAN_LIMIT',
  reason: 'month',
  unit: 'script',
  needed: 30,
  left: 10,
  resets_at: '2026-12-01T00:00:00Z',
  soft: false,
  choices: ['upgrade', 'fewer', 'wait'],
  admins: [],
  ...extra,
});
const view = (extra, flow = 'batch', context = {}) =>
  r.limitView(r.readPlanLimit(body(extra), { flow }), { now: NOW, ...context });

test('the 402 body is read into the dialog shape, and anything else is not a plan refusal', () => {
  assert.deepEqual(r.readPlanLimit(body(), { flow: 'batch' }), {
    reason: 'month',
    unit: 'script',
    needed: 30,
    left: 10,
    resetsAt: '2026-12-01T00:00:00Z',
    soft: false,
    choices: ['upgrade', 'fewer', 'wait'],
    admins: [],
    detail: 'This needs 30 scripts.',
    fits: null, // Phase 1.61: not sent by an older server
    actionUnit: null,
    actionCost: null,
    flow: 'batch',
  });
  assert.equal(r.readPlanLimit({ code: 'SPACE_INVALID' }), null);
  assert.equal(r.readPlanLimit(null), null);
  assert.equal(r.readPlanLimit(body({ reason: 'surprise' })).reason, 'month');
  assert.equal(r.readPlanLimit(body({ resets_at: null })).resetsAt, null);
});

const failed = (status, data, config = {}) => ({
  response: { status, data },
  config,
  message: 'Request failed with status code 402',
});

test("a failed call that is a 402 PLAN_LIMIT is marked, says the server's words and opens the dialog once", () => {
  r.closeLimit();
  const error = failed(402, body(), { mstPlanFlow: 'batch' });
  assert.equal(r.markPlanLimit(error), true);
  assert.equal(r.isPlanLimit(error), true);
  assert.equal(error.status, 402);
  assert.equal(error.message, 'This needs 30 scripts.');
  assert.equal(error.planLimit.flow, 'batch');
  assert.equal(r.currentLimit(), error.planLimit); // the dialog is open on it
  r.closeLimit();
  assert.equal(r.currentLimit(), null);
});

test('a quiet call (mstQuietLimit, a join with no free seat) is marked as the refusal, but the dialog stays shut', () => {
  r.closeLimit();
  const error = failed(402, body({ reason: 'seats' }), { mstQuietLimit: true });
  assert.equal(r.markPlanLimit(error), true);
  assert.equal(r.isPlanLimit(error), true);
  assert.equal(error.planLimit.reason, 'seats');
  assert.equal(r.currentLimit(), null);
});

test('no other failure is marked or opens the dialog', () => {
  r.closeLimit();
  for (const error of [
    failed(402, { code: 'SOMETHING_ELSE' }),
    failed(403, body()),
    failed(500, body()),
    { message: 'Network Error' },
  ]) {
    assert.equal(r.markPlanLimit(error), false);
    assert.equal(r.isPlanLimit(error), false);
  }
  assert.equal(r.currentLimit(), null);
  assert.equal(r.isPlanLimit(undefined), false);
});

test('the dialog tells listeners when it opens and closes', () => {
  let calls = 0;
  const stop = r.subscribeLimit(() => (calls += 1));
  r.openLimit(r.readPlanLimit(body()));
  r.closeLimit();
  stop();
  r.openLimit(r.readPlanLimit(body()));
  r.closeLimit();
  assert.equal(calls, 2);
});

test('a month limit says what is needed and left, when it resets, and that nothing was uploaded', () => {
  const v = view();
  assert.equal(v.title, 'Not enough scripts left');
  assert.equal(v.main, 'This needs 30 scripts. You have 10 left; they reset on 1\u00a0Dec.');
  assert.equal(v.sub, 'Nothing was uploaded; your choices are kept until you leave this page.');
  assert.deepEqual(v.rows, [{ id: 'fewer', title: 'Grade 10 now', line: 'Remove 20 scripts, then start grading' }]);
  assert.deepEqual(v.footer, { id: 'wait', label: 'Wait until 1 Dec' });
  assert.equal(v.adminLine, null);
});

test('a day limit says more come at midnight UK time, and a total limit says the free allowance', () => {
  const day = view({ reason: 'day' });
  assert.equal(day.main, 'This needs 30 scripts. You have 10 left today; more at midnight UK time.');
  assert.deepEqual(day.footer, { id: 'wait', label: 'Wait until midnight UK time' });
  const total = view({ reason: 'total', resets_at: null, choices: ['upgrade', 'fewer'] });
  assert.equal(total.main, 'This needs 30 scripts. You have 10 left in your free allowance.');
  assert.deepEqual(total.footer, { id: 'close', label: 'Close' });
});

test('a paused organisation names it, and a member is told who can help but an admin is not', () => {
  const ended = (context) =>
    view(
      {
        reason: 'plan_ended',
        unit: 'other',
        needed: 1,
        left: 0,
        resets_at: null,
        choices: ['ask_admin'],
        admins: ['Sam Lee', 'Ana Diaz'],
      },
      null,
      context
    );
  const member = ended({ orgName: 'Oak Primary School', you: 'Bo Chan' });
  assert.equal(member.title, 'AI work is paused');
  assert.equal(member.main, "Oak Primary School's plan has ended, so AI work is paused here.");
  assert.equal(member.adminLine, "Sam Lee and Ana Diaz can upgrade Oak Primary School's plan.");
  assert.equal(member.sub, null);
  assert.equal(ended({ orgName: 'Oak Primary School', you: 'Sam Lee' }).adminLine, null);
});

test('a plan without the feature, and a full organisation, have their own words', () => {
  const off = view({ reason: 'feature_off', unit: 'quiz_ai', choices: [] });
  assert.equal(off.title, 'Not in your plan');
  assert.equal(off.main, "Your plan doesn't include this.");
  const seats = view({ reason: 'seats', unit: 'seat', choices: ['ask_admin'], resets_at: null }, null, {
    contact: 'mailto:help@mysmartteach.com',
  });
  assert.equal(seats.title, 'No seats left');
  assert.equal(seats.main, 'All seats are in use.');
  assert.deepEqual(seats.rows, [{ id: 'contact', title: 'Get in touch', line: 'To add seats or change plan' }]);
  assert.deepEqual(view({ reason: 'seats', unit: 'seat', choices: [], resets_at: null }, null).rows, []); // no contact: no link
});

test('each unit is named in the title and the main line, one or many', () => {
  assert.equal(
    view({ unit: 'feedback_document', needed: 5, left: 2 }, null).main,
    'This needs 5 feedback documents. You have 2 left; they reset on 1\u00a0Dec.'
  );
  assert.equal(
    view({ unit: 'feedback_document', needed: 1, left: 0 }, null).main,
    'This needs 1 feedback document. You have 0 left; they reset on 1\u00a0Dec.'
  );
  assert.equal(view({ unit: 'quiz_ai', needed: 2, left: 0 }, null).title, 'Not enough quizzes made with AI left');
  assert.equal(
    view({ unit: 'other', reason: 'day', needed: 1, left: 0 }, null).main,
    'This needs 1 AI action. You have 0 left today; more at midnight UK time.'
  );
  assert.equal(view({ unit: 'assessment', needed: 1, left: 0 }, null).title, 'Not enough assessments left');
});

test("Quick's upload count is at least, its handoff count is exact, and both name the scripts", () => {
  assert.equal(view({}, 'quick').main, 'This needs at least 30 scripts. You have 10 left; they reset on 1\u00a0Dec.');
  assert.equal(view({}, 'quick').sub, 'Nothing was uploaded; your choices are kept until you leave this page.');
  assert.equal(view({}, 'handoff').main, 'This needs 30 scripts. You have 10 left; they reset on 1\u00a0Dec.');
  assert.equal(view({}, 'handoff').sub, null);
});

test('Grade 10 now is only for a batch upload that has some room, and never an Upgrade row', () => {
  assert.deepEqual(view({}, 'quick').rows, []);
  assert.deepEqual(view({}, 'manual').rows, []);
  assert.deepEqual(view({ left: 0 }, 'batch').rows, []);
  assert.deepEqual(view({ choices: ['upgrade', 'wait'] }, 'batch').rows, []);
  for (const flow of ['batch', 'quick', 'manual', 'handoff', null]) {
    assert.ok(
      !view({ choices: ['upgrade', 'fewer', 'ask_admin', 'wait'], soft: true }, flow, {
        contact: 'mailto:a@b.co',
      }).rows.some((row) => row.id === 'upgrade')
    );
  }
});

test('a soft limit at its ceiling offers Get in touch only when there is a contact', () => {
  const soft = { soft: true, needed: 5, left: 0, choices: ['wait'] };
  assert.deepEqual(view(soft, 'batch', { contact: 'mailto:help@mysmartteach.com' }).rows, [
    { id: 'contact', title: 'Get in touch', line: 'We can raise your fair-use limit' },
  ]);
  assert.deepEqual(view(soft, 'batch').rows, []);
});

test('the admins are named plainly, up to three, and then counted', () => {
  assert.equal(r.joinNames([]), '');
  assert.equal(r.joinNames(['Sam Lee']), 'Sam Lee');
  assert.equal(r.joinNames(['Sam Lee', 'Ana Diaz']), 'Sam Lee and Ana Diaz');
  assert.equal(r.joinNames(['Sam Lee', 'Ana Diaz', 'Bo Chan']), 'Sam Lee, Ana Diaz and Bo Chan');
  assert.equal(r.joinNames(['A', 'B', 'C', 'D', 'E']), 'A, B, C and 2 others');
});

test("the assistant's marked reply is the same refusal, wherever the server puts the marker", () => {
  const inFrame = r.limitFromMessage({
    type: 'error',
    code: 'PLAN_LIMIT',
    extra: body({ reason: 'day', unit: 'other', needed: 1, left: 0 }),
    payload: { message: 'Slow down' },
  });
  assert.equal(inFrame.reason, 'day');
  assert.equal(inFrame.unit, 'other');
  const inPayload = r.limitFromMessage({
    type: 'error',
    payload: { message: 'No more today', code: 'PLAN_LIMIT', extra: body({ reason: 'day', unit: 'other' }) },
  });
  assert.equal(inPayload.reason, 'day');
  const flat = r.limitFromMessage({
    type: 'error',
    payload: { message: 'Too many', code: 'PLAN_LIMIT', reason: 'day', unit: 'other', needed: 1, left: 0 },
  });
  assert.equal(flat.detail, 'Too many');
  assert.equal(r.limitFromMessage({ type: 'stream_token', payload: { token: 'hi' } }), null);
  assert.equal(r.limitFromMessage(null), null);
});

test('a Quick preparation stopped at the handoff opens the same dialog, with the exact count', () => {
  const record = {
    id: 'q1',
    revision: 3,
    status: 'needs_input',
    error: 'Not enough scripts: this needs 40, and you have 25 left.',
    result: { kind: 'plan_limit' },
  };
  const limit = r.limitFromRecord(record);
  assert.equal(limit.needed, 40);
  assert.equal(limit.left, 25);
  assert.equal(limit.flow, 'handoff');
  assert.equal(r.limitView(limit, { now: NOW }).main, 'This needs 40 scripts. You have 25 left.'); // no reset date was sent
  const exact = r.limitFromRecord({
    ...record,
    result: { kind: 'plan_limit', needed: 41, left: 26, resets_at: '2026-12-01T00:00:00Z' },
  });
  assert.deepEqual([exact.needed, exact.left, exact.resetsAt], [41, 26, '2026-12-01T00:00:00Z']);
  assert.equal(r.limitFromRecord({ ...record, result: { kind: 'question_paper_needed' } }), null);
  assert.equal(r.limitFromRecord({ ...record, status: 'failed' }), null);
  assert.equal(r.limitFromRecord(null), null);
});

test('"Grade 10 now" leaves how many scripts have room, and the step counts down what to remove', () => {
  r.setFewer(10);
  assert.equal(r.currentFewer(), 10);
  assert.equal(r.fewerToRemove(30, r.currentFewer()), 20);
  assert.equal(r.fewerToRemove(25, 10), 15); // as scripts are removed the number goes down
  assert.equal(r.fewerToRemove(10, 10), 0); // and goes when the rest fit
  assert.equal(r.fewerToRemove(30, null), 0);
  r.clearFewer();
  assert.equal(r.currentFewer(), null);
});
