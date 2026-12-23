// The owner's Changes page's Action filter (Phase 1.67, F8): this phase's actions can be chosen, each with its words. Phase
// 1.70 adds AI models' two, and how their "Before → After" reads (design.md §5.9).
// Area: owner
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHANGE_FILTER, CHANGE_WORDS, changeLabel } from '../src/areas/owner/billing/billingWords.js';
import { changeItems, wholeNames } from '../src/areas/owner/billing/changeWords.js';

const NEW = [
  'end_access',
  'restore_access',
  'set_trial_auto',
  'voucher_made',
  'voucher_edited',
  'voucher_off',
  'voucher_on',
  'voucher_sent',
  'set_ai_model',
  'set_claude',
];

test("the Action filter lists End access, Restore, the trial switch, and the vouchers' and AI models' actions", () => {
  for (const key of NEW) assert.ok(CHANGE_FILTER.includes(key), key);
  assert.equal(new Set(CHANGE_FILTER).size, CHANGE_FILTER.length);
});

test('every action in the filter has its own words, never a made-up label', () => {
  for (const key of CHANGE_FILTER) assert.ok(CHANGE_WORDS[key], key);
  assert.equal(changeLabel('voucher_sent'), 'Emailed a voucher');
  assert.equal(changeLabel('voucher_off'), 'Switched a voucher off');
});

test("a change of a job's model, of its fallback and of Claude's switch reads in the words the owner saw", () => {
  const lines = (before, after) => changeItems(before, after).map((line) => line.text);
  const job = (field, model) => ({ [field]: { "Mark students' work": model } });
  assert.deepEqual(lines(job('ai_model', 'Claude Sonnet 5.6'), job('ai_model', 'Claude Opus 5.6')), [
    "AI model: Mark students' work: Claude Sonnet 5.6 → Claude Opus 5.6",
  ]);
  assert.deepEqual(lines(job('ai_fallback', 'Gemini 3.7 Flash'), job('ai_fallback', 'Gemini 3.8 Flash')), [
    "AI fallback: Mark students' work: Gemini 3.7 Flash → Gemini 3.8 Flash",
  ]);
  assert.deepEqual(lines({ claude: true }, { claude: false }), ['Claude: On → Off']);
  assert.equal(changeLabel('set_ai_model'), 'Changed an AI model');
  assert.equal(changeLabel('set_claude'), 'Switched Claude on or off');
});

test('the names of two AI models break only after the arrow, never inside a name', () => {
  const pieces = (value) => wholeNames(value).split(' '); // a no-break space isn't a place to break
  assert.deepEqual(pieces('Claude Sonnet 5.6 → Claude Opus 5.6'), [
    'Claude\u00a0Sonnet\u00a05.6\u00a0→',
    'Claude\u00a0Opus\u00a05.6',
  ]);
});
