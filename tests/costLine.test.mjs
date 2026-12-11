// The cost before the action (Phase 1.61, C4; SOT-8, design §3.7): the wizard's "About …" with the warning when it doesn't fit,
// Quick's "At least …", feedback's "About … credits", and nothing while credits are off or nothing is chosen.
// Area: assessments
import test from 'node:test';
import assert from 'node:assert/strict';
import { bundleOf } from './plansBundle.mjs';

const r = await bundleOf(`export * from './src/components/assessments/costLine.js';
export { readPlanMe } from './src/services/plansService.js';`);

const meOf = (left, creditsOn = true) =>
  r.readPlanMe({
    launched: true,
    plan: { name: 'Teacher Free', status: 'free' },
    credits_on: creditsOn,
    costs: { script: 10, feedback_document: 15, quiz_ai: 2, assessment: 2, other: 1 },
    allowances: [{ unit: 'credits', period: 'month', limit: 8000, used: 8000 - left, left }],
  });
const text = (line) => line.parts.map((part) => part.text).join('');

test('a marking upload costs its scripts plus the assessment: 5 scripts make 52', () => {
  assert.equal(r.markingCost(meOf(22), 5), 52);
  assert.equal(r.markingCost(meOf(22), 32), 322);
  assert.equal(r.markingCost(meOf(22), 0), null); // nothing chosen yet
  assert.equal(r.markingCost(meOf(22, false), 5), null); // credits off: the unit view stays
});

test('the wizard line: "About 320 credits · you have 6,760", with the numbers marked heavier', () => {
  const line = r.costLine('about', { cost: 320, left: 6760 });
  assert.equal(text(line), 'About 320 credits · you have 6,760');
  assert.equal(line.warn, false);
  assert.deepEqual(
    line.parts.filter((part) => part.strong).map((part) => part.text),
    ['320', '6,760']
  );
});

test("when the cost is more than what is left it warns in words: SOT-1.10's 52 against 22", () => {
  const line = r.costLine('about', { cost: 52, left: 22 });
  assert.equal(text(line), 'About 52 credits · you have 22 · not enough for all of these');
  assert.equal(line.warn, true);
  assert.equal(r.costLine('about', { cost: 22, left: 22 }).warn, false); // exactly enough fits
});

test('Quick says "At least", and warns the same way', () => {
  assert.equal(text(r.costLine('atLeast', { cost: 82, left: 6760 })), 'At least 82 credits · you have 6,760');
  const low = r.costLine('atLeast', { cost: 82, left: 40 });
  assert.equal(text(low), 'At least 82 credits · you have 40 · not enough for all of these');
  assert.equal(low.warn, true);
});

test('feedback for a whole class shows only its cost: 30 students make 450', () => {
  assert.equal(r.feedbackCost(meOf(1000), 30), 450);
  assert.equal(text(r.costLine('feedback', { cost: 450, left: 10 })), 'About 450 credits');
  assert.equal(r.costLine('feedback', { cost: 450, left: 10 }).warn, false);
  assert.equal(r.feedbackCost(meOf(1000), 0), null);
  assert.equal(r.feedbackCost(meOf(1000, false), 30), null);
});

test('no cost, no line', () => {
  assert.equal(r.costLine('about', { cost: null, left: 5 }), null);
});
