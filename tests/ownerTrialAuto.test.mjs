// Automatic trials in the owner's Plan settings (Phase 1.67, S5.4; design §3.11, SOT-8): the switch's state and hint,
// what a save sends, the preview's line, and the record's words.
// Area: owner
import test from 'node:test';
import assert from 'node:assert/strict';
import { changeLabel } from '../src/areas/owner/billing/billingWords.js';
import { changeLines, settingsConfirmation } from '../src/areas/owner/billing/changeWords.js';
import {
  settingsAsked,
  settingsChanged,
  settingsToBody,
  settingsToForm,
  trialAutoHint,
  trialAutoState,
  validateSettings,
} from '../src/areas/owner/billing/settingsRules.js';

const NOW = new Date('2030-11-24T12:00:00Z');
const ON = {
  plans_launch_at: null,
  early_access_end_on: '2031-08-31',
  trial_days_personal: 30,
  trial_days_org: 14,
  pages_per_script: 4,
  trial_auto: true,
  trial_auto_off_since: null,
};
const OFF = { ...ON, trial_auto: false, trial_auto_off_since: '2030-12-14T20:30:00Z' };

test('the switch starts as the server has it, and an untouched form sends nothing', () => {
  assert.equal(settingsToForm(ON).trialAuto, true);
  assert.equal(settingsToForm(OFF).trialAuto, false);
  assert.equal(settingsToForm({ ...ON, trial_auto: undefined }).trialAuto, true, 'no answer reads on, as at release');
  for (const settings of [ON, OFF]) {
    const form = settingsToForm(settings);
    assert.deepEqual(validateSettings(form, settings, NOW), {});
    assert.equal(settingsChanged(form, settings), false);
    assert.deepEqual(settingsAsked(form, settings), {});
  }
});

test('switching it sends trial_auto alone, with the reason, and switching it back sends nothing', () => {
  const on = settingsToForm(ON);
  assert.deepEqual(settingsAsked({ ...on, trialAuto: false }, ON), { trial_auto: false });
  assert.deepEqual(settingsToBody({ ...on, trialAuto: false }, ON, 'Vouchers are the trials now'), {
    reason: 'Vouchers are the trials now',
    trial_auto: false,
  });
  assert.deepEqual(settingsAsked({ ...settingsToForm(OFF), trialAuto: true }, OFF), { trial_auto: true });
  assert.equal(settingsChanged({ ...on, trialAuto: true }, ON), false, 'flipped and flipped back');
  assert.deepEqual(Object.keys(settingsAsked({ ...on, trialAuto: false, trialPersonal: '21' }, ON)), [
    'trial_auto',
    'trial_days_personal',
  ]);
});

test('the state says On, or Off since the UK day it was switched off; a flip not yet saved says when you save', () => {
  assert.equal(trialAutoState(settingsToForm(ON), ON), 'On');
  assert.equal(trialAutoState(settingsToForm(OFF), OFF), 'Off since 14 Dec 2030');
  const lateNight = { ...OFF, trial_auto_off_since: '2030-07-14T23:30:00Z' };
  assert.equal(trialAutoState(settingsToForm(lateNight), lateNight), 'Off since 15 Jul 2030', "London's day (BST)");
  const unknown = { ...OFF, trial_auto_off_since: null };
  assert.equal(trialAutoState(settingsToForm(unknown), unknown), 'Off', 'no record says when');
  const garbled = { ...OFF, trial_auto_off_since: 'not a time' };
  assert.equal(trialAutoState(settingsToForm(garbled), garbled), 'Off');
  // T5: the switch waits for the page's Save, so a flip says so.
  assert.equal(trialAutoState({ ...settingsToForm(ON), trialAuto: false }, ON), 'Off when you save');
  assert.equal(trialAutoState({ ...settingsToForm(OFF), trialAuto: true }, OFF), 'On when you save');
  assert.equal(trialAutoState({ ...settingsToForm(ON), trialAuto: true }, undefined), 'On', 'nothing loaded: on');
});

test('the hint names the trial lengths the form shows, and "no" trial for 0', () => {
  const form = settingsToForm(ON);
  assert.equal(
    trialAutoHint(form, ON),
    'On: new teachers get a 30-day Teacher Pro trial, and new organisations a 14-day trial. ' +
      'Off: new teachers start on Teacher Free, and a new organisation is paused until its admin uses a voucher. ' +
      'Either way, trials already running carry on.'
  );
  assert.match(
    trialAutoHint({ ...form, trialPersonal: '21' }, ON),
    /^On: new teachers get a 21-day Teacher Pro trial,/
  );
  assert.match(trialAutoHint({ ...form, trialPersonal: '2x' }, ON), /a 30-day Teacher Pro/, 'a typo shows the saved');
  assert.match(trialAutoHint({ ...form, trialPersonal: '400' }, ON), /a 30-day Teacher Pro/, 'over 365 too');
  assert.match(trialAutoHint({ ...form, trialOrg: '0' }, ON), /and new organisations no trial\. /);
  assert.match(trialAutoHint({ ...form, trialPersonal: '0' }, ON), /^On: new teachers get no Teacher Pro trial,/);
});

test("the preview's line says who it reaches, and the record reads On → Off", () => {
  const off = { setting: 'trial_auto', before: { trial_auto: true }, after: { trial_auto: false } };
  assert.deepEqual(settingsConfirmation({ changes: [off] }, null, NOW), [
    {
      line: 'Automatic trials: On → Off',
      notes: [{ warn: '', text: "Teachers who sign up from now on won't get a trial." }],
    },
  ]);
  const on = { setting: 'trial_auto', before: false, after: true }; // a bare value reads the same
  assert.deepEqual(settingsConfirmation({ changes: [on] }, null, NOW), [
    {
      line: 'Automatic trials: Off → On',
      notes: [{ warn: '', text: 'Teachers who sign up from now on will get a trial.' }],
    },
  ]);
  assert.deepEqual(changeLines({ trial_auto: true }, { trial_auto: false }), {
    shown: [{ key: 'Automatic trials', from: 'On', to: 'Off' }],
    more: 0,
  });
  assert.equal(changeLabel('set_trial_auto'), 'Switched Automatic trials');
});
