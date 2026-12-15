// The owner's Changes page's Action filter (Phase 1.67, F8): this phase's actions can be chosen, each with its words.
// Area: owner
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHANGE_FILTER, CHANGE_WORDS, changeLabel } from '../src/areas/owner/billing/billingWords.js';

const NEW = [
  'end_access',
  'restore_access',
  'set_trial_auto',
  'voucher_made',
  'voucher_edited',
  'voucher_off',
  'voucher_on',
  'voucher_sent',
];

test("the Action filter lists End access, Restore, the trial switch and the vouchers' actions", () => {
  for (const key of NEW) assert.ok(CHANGE_FILTER.includes(key), key);
  assert.equal(new Set(CHANGE_FILTER).size, CHANGE_FILTER.length);
});

test('every action in the filter has its own words, never a made-up label', () => {
  for (const key of CHANGE_FILTER) assert.ok(CHANGE_WORDS[key], key);
  assert.equal(changeLabel('voucher_sent'), 'Emailed a voucher');
  assert.equal(changeLabel('voucher_off'), 'Switched a voucher off');
});
