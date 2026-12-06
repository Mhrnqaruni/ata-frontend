// The plan settings page's rules (Phase 1.53, S6.1; SOT-9, SOT-21.1; L5's final shapes, v1.2): the launch (now or later,
// fixed after), the cut-off, the early-access end as a UK day, the support contact, trial ceilings shaped like limits,
// credits listed from what the server holds, what a save sends, and the settings shown but not changed here.
// Area: owner
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  changedLabels,
  credit,
  creditRows,
  launchState,
  otherSettings,
  parseDomains,
  settingsToBody,
  settingsToForm,
  supportValue,
  validateSettings,
} from '../src/areas/owner/billing/settingsRules.js';

const NOW = new Date('2026-11-24T12:00:00Z');

const SETTINGS = {
  launched: false,
  plans_launch_at: null,
  launch_locked: false,
  early_access_cutoff: null,
  early_access_cutoff_effective: null,
  early_access_end: '2027-08-31T22:59:59Z',
  early_access_end_on: '2027-08-31',
  trial_days_personal: 30,
  trial_days_org: 30,
  trial_ceilings: {
    script: { day: 60 },
    assessment: { day: 20 },
    feedback_document: { day: 60 },
    quiz_ai: { day: 20 },
    other: { day: 100 },
  },
  credits_per_unit: {
    script: '10.00',
    feedback_document: '15',
    quiz_ai: '2',
    assessment: '2',
    other: '1',
    pupil_answer: '0',
  },
  pages_per_script: 4,
  first_class_set_scripts: 30,
  blocked_domains: ['mailinator.com', 'tempmail.test'],
  terms_version: '2026-11',
  org_terms_version: '2026-11-org',
  support_contact: null,
  support_contact_missing: true,
};

test('plans are dormant until the launch date arrives, and then the date is fixed', () => {
  assert.deepEqual(launchState(SETTINGS, NOW), { state: 'off', launched: false, locked: false, at: null });
  assert.equal(launchState({ plans_launch_at: '2026-12-01T09:00:00Z' }, NOW).state, 'scheduled');
  const live = launchState({ plans_launch_at: '2026-11-01T09:00:00Z' }, NOW);
  assert.equal(live.state, 'live');
  assert.equal(live.locked, true);
});

test('settings become a form with the end on its UK day and credits as plain numbers', () => {
  const form = settingsToForm(SETTINGS);
  assert.equal(form.end, '2027-08-31');
  assert.equal(form.launch, '');
  assert.equal(form.credits.script, '10');
  assert.equal(form.ceilings.other, '100');
  assert.equal(form.pages, '4');
  assert.deepEqual(validateSettings(form, SETTINGS, NOW), {});
  assert.deepEqual(changedLabels(form, SETTINGS), []);
});

test('the launch date is now or later, never earlier', () => {
  const base = settingsToForm(SETTINGS);
  assert.ok(validateSettings({ ...base, launch: '2026-11-01T09:00' }, SETTINGS, NOW).launch);
  assert.equal(validateSettings({ ...base, launch: '2026-12-01T09:00' }, SETTINGS, NOW).launch, undefined);
  assert.equal(validateSettings({ ...base, launchNow: true }, SETTINGS, NOW).launch, undefined);
  // two minutes behind the clock is still "now" (the server allows the same): the owner took a moment to type it
  assert.equal(validateSettings({ ...base, launch: '2026-11-24T11:58' }, SETTINGS, NOW).launch, undefined);
  assert.ok(validateSettings({ ...base, launch: '2026-11-24T11:57' }, SETTINGS, NOW).launch);
  assert.ok(validateSettings({ ...base, launch: 'tomorrow' }, SETTINGS, NOW).launch);
});

test('once the launch date has arrived it cannot change', () => {
  const live = { ...SETTINGS, plans_launch_at: '2026-11-01T09:00:00Z', launch_locked: true, launched: true };
  const form = settingsToForm(live);
  assert.deepEqual(validateSettings(form, live, NOW), {});
  assert.ok(validateSettings({ ...form, launch: '2026-12-25T09:00' }, live, NOW).launch);
  assert.ok(validateSettings({ ...form, launchNow: true }, live, NOW).launch);
});

test('the cut-off is never before the launch, and early access only ends later', () => {
  const base = { ...settingsToForm(SETTINGS), launch: '2026-12-01T09:00' };
  assert.equal(validateSettings({ ...base, cutoff: '2026-12-01T09:00' }, SETTINGS, NOW).cutoff, undefined);
  assert.equal(validateSettings({ ...base, cutoff: '2026-12-20T09:00' }, SETTINGS, NOW).cutoff, undefined);
  assert.ok(validateSettings({ ...base, cutoff: '2026-11-30T09:00' }, SETTINGS, NOW).cutoff);
  assert.ok(
    validateSettings({ ...settingsToForm(SETTINGS), cutoff: '2026-12-20T09:00' }, SETTINGS, NOW).cutoff,
    'no launch yet'
  );
  const blank = { ...base, cutoff: '' };
  assert.equal(validateSettings(blank, SETTINGS, NOW).cutoff, undefined, 'blank follows the launch');
  assert.ok(validateSettings({ ...base, end: '2027-08-30' }, SETTINGS, NOW).end);
  assert.equal(validateSettings({ ...base, end: '2027-09-30' }, SETTINGS, NOW).end, undefined);
});

test('the support contact is an email or an https address', () => {
  assert.deepEqual(supportValue(' help@mst.co.uk '), { value: 'mailto:help@mst.co.uk', problem: '' });
  assert.deepEqual(supportValue('mailto:help@mst.co.uk'), { value: 'mailto:help@mst.co.uk', problem: '' });
  assert.equal(supportValue('https://mst.co.uk/help').problem, '');
  assert.notEqual(supportValue('http://mst.co.uk').problem, '');
  assert.notEqual(supportValue('call us').problem, '');
  assert.deepEqual(supportValue(''), { value: '', problem: '' });
});

test('trial lengths, ceilings, credits and pages are checked as the server checks them', () => {
  const base = settingsToForm(SETTINGS);
  assert.ok(validateSettings({ ...base, trialPersonal: '400' }, SETTINGS, NOW).trialPersonal);
  assert.ok(validateSettings({ ...base, trialOrg: '' }, SETTINGS, NOW).trialOrg);
  assert.equal(validateSettings({ ...base, trialOrg: '0' }, SETTINGS, NOW).trialOrg, undefined, '0 means none');
  assert.ok(validateSettings({ ...base, pages: '0' }, SETTINGS, NOW).pages);
  assert.ok(validateSettings({ ...base, pages: '51' }, SETTINGS, NOW).pages);
  assert.ok(
    validateSettings({ ...base, ceilings: { ...base.ceilings, script: '-1' } }, SETTINGS, NOW)['ceiling.script']
  );
  assert.equal(
    validateSettings({ ...base, ceilings: { ...base.ceilings, script: '' } }, SETTINGS, NOW)['ceiling.script'],
    undefined
  );
  assert.equal(credit('0.5'), 0.5);
  assert.equal(credit(''), null);
  assert.equal(credit('ten'), undefined);
  assert.ok(
    validateSettings({ ...base, credits: { ...base.credits, script: 'ten' } }, SETTINGS, NOW)['credits.script']
  );
});

test('a settings save sends only what changed, with its reason', () => {
  const base = settingsToForm(SETTINGS);
  assert.deepEqual(settingsToBody(base, SETTINGS, 'No change'), { reason: 'No change' });
  const body = settingsToBody(
    { ...base, launch: '2026-12-01T09:00', support: 'help@mst.co.uk', pages: '5', end: '2027-09-30' },
    SETTINGS,
    'Launch day agreed'
  );
  assert.equal(body.reason, 'Launch day agreed');
  assert.equal(body.plans_launch_at, '2026-12-01T09:00:00.000Z');
  assert.equal(body.support_contact, 'mailto:help@mst.co.uk');
  assert.equal(body.pages_per_script, 5);
  assert.equal(body.early_access_end, '2027-09-30', 'a UK day, which the server ends at the end of that day');
  assert.equal('trial_days_org' in body, false);
  assert.deepEqual(changedLabels({ ...base, support: 'help@mst.co.uk', pages: '5' }, SETTINGS), [
    'Support contact',
    'Pages per script',
  ]);
});

test('"Launch now" sends the word now, and clearing a date or the contact sends null', () => {
  const base = settingsToForm(SETTINGS);
  const now = settingsToBody({ ...base, launchNow: true }, SETTINGS, 'Go live today');
  assert.equal(now.plans_launch_at, 'now', 'the server stores its own clock');
  const scheduled = { ...SETTINGS, plans_launch_at: '2026-12-01T09:00:00Z', support_contact: 'mailto:a@b.co' };
  const cleared = settingsToBody(
    { ...settingsToForm(scheduled), launch: '', support: '', cutoff: '' },
    scheduled,
    'Pushed back'
  );
  assert.equal(cleared.plans_launch_at, null);
  assert.equal(cleared.support_contact, null);
  assert.equal('early_access_cutoff' in cleared, false, 'a blank cut-off was already blank');
});

test("the early-access end is read as the UK day the server gives, or from an older answer's instant", () => {
  assert.equal(settingsToForm(SETTINGS).end, '2027-08-31');
  const older = { ...SETTINGS, early_access_end_on: undefined };
  assert.equal(settingsToForm(older).end, '2027-08-31', "an instant is read on London's clock");
  const dateOnly = { ...SETTINGS, early_access_end_on: undefined, early_access_end: '2027-08-31' };
  assert.equal(settingsToForm(dateOnly).end, '2027-08-31');
});

test("a trial ceiling is a unit's day limit, and only the units that changed are sent", () => {
  const base = settingsToForm(SETTINGS);
  assert.equal(base.ceilings.script, '60');
  const body = settingsToBody(
    { ...base, ceilings: { ...base.ceilings, script: '70', quiz_ai: '' } },
    SETTINGS,
    'More room for the pilots'
  );
  assert.deepEqual(body.trial_ceilings, { script: { day: 70 }, quiz_ai: { day: null } });
  const held = { ...SETTINGS, trial_ceilings: { ...SETTINGS.trial_ceilings, script: { day: 60, month: 500 } } };
  const kept = settingsToBody(
    { ...settingsToForm(held), ceilings: { ...settingsToForm(held).ceilings, script: '65' } },
    held,
    'Raised'
  );
  assert.deepEqual(kept.trial_ceilings, { script: { day: 65, month: 500 } }, 'what else the server holds stays');
  const bare = { ...SETTINGS, trial_ceilings: { script: 60 } };
  assert.equal(settingsToForm(bare).ceilings.script, '60', 'an older answer was the bare number');
  assert.deepEqual(
    settingsToBody(
      { ...settingsToForm(bare), ceilings: { ...settingsToForm(bare).ceilings, script: '61' } },
      bare,
      'Raised'
    ).trial_ceilings,
    { script: { day: 61 } }
  );
});

test('credits are listed from the units the server holds, and only the ones changed are sent', () => {
  assert.deepEqual(
    creditRows(SETTINGS).map((row) => row.key),
    ['script', 'feedback_document', 'quiz_ai', 'assessment', 'other', 'pupil_answer']
  );
  const some = { ...SETTINGS, credits_per_unit: { script: '10', mystery_unit: '3' } };
  assert.deepEqual(creditRows(some), [
    { key: 'script', label: 'Marked script' },
    { key: 'mystery_unit', label: 'Mystery unit' },
  ]);
  assert.deepEqual(Object.keys(settingsToForm(some).credits), ['script', 'mystery_unit']);
  assert.deepEqual(
    validateSettings(settingsToForm(some), some, NOW),
    {},
    'a unit the server does not hold is not asked for'
  );
  const base = settingsToForm(SETTINGS);
  const body = settingsToBody(
    { ...base, credits: { ...base.credits, script: '12', other: '0.5' } },
    SETTINGS,
    'Costs moved'
  );
  assert.deepEqual(body.credits_per_unit, { script: 12, other: 0.5 });
  assert.deepEqual(creditRows({}), [], 'nothing held, nothing to edit');
});

test('the terms versions are shown, not changed here, and read safely when the server leaves them out', () => {
  assert.deepEqual(otherSettings(SETTINGS), { termsVersion: '2026-11', orgTermsVersion: '2026-11-org' });
  assert.deepEqual(otherSettings({}), { termsVersion: '', orgTermsVersion: '' });
  assert.deepEqual(otherSettings(undefined), { termsVersion: '', orgTermsVersion: '' });
  const form = settingsToForm({});
  assert.equal(form.end, '');
  assert.deepEqual(form.credits, {});
  assert.equal(form.ceilings.script, '');
  assert.equal(form.firstClass, '');
  assert.equal(form.domains, '');
  // nothing in the form can reach a terms version
  const body = settingsToBody({ ...settingsToForm(SETTINGS), firstClass: '40', domains: 'a.test' }, SETTINGS, 'Why');
  assert.equal('terms_version' in body, false);
  assert.equal('org_terms_version' in body, false);
});

test('once plans have launched, the cut-off only moves later than the one in force', () => {
  const live = {
    ...SETTINGS,
    launched: true,
    plans_launch_at: '2026-11-01T09:00:00Z',
    launch_locked: true,
    early_access_cutoff: '2026-12-01T00:00:00Z',
    early_access_cutoff_effective: '2026-12-01T00:00:00Z',
  };
  const form = settingsToForm(live);
  assert.deepEqual(validateSettings(form, live, NOW), {});
  assert.ok(
    validateSettings({ ...form, cutoff: '2026-11-20T09:00' }, live, NOW).cutoff,
    'after the launch but before the one in force'
  );
  assert.equal(validateSettings({ ...form, cutoff: '2026-12-20T09:00' }, live, NOW).cutoff, undefined);
  assert.ok(validateSettings({ ...form, cutoff: '2026-10-20T09:00' }, live, NOW).cutoff, 'and never before the launch');
});

test('the blocked domains are typed one a line or separated by commas, tidied and listed once', () => {
  assert.deepEqual(parseDomains('Mailinator.com\n  tempmail.test , @10minutemail.test;mailinator.com'), {
    list: ['mailinator.com', 'tempmail.test', '10minutemail.test'],
    bad: [],
  });
  assert.deepEqual(parseDomains('a.test b.test').list, ['a.test', 'b.test'], 'spaces separate too');
  assert.deepEqual(parseDomains(''), { list: [], bad: [] });
  assert.deepEqual(parseDomains(undefined), { list: [], bad: [] });
  assert.deepEqual(parseDomains('mailinator, user@mailinator.com, ok.test, -bad.test'), {
    list: ['ok.test'],
    bad: ['mailinator', 'user@mailinator.com', '-bad.test'],
  });
});

test('the first class set is a whole number of scripts, 0 or more, and the domains must be domains', () => {
  const base = settingsToForm(SETTINGS);
  assert.equal(base.firstClass, '30');
  assert.equal(base.domains, 'mailinator.com\ntempmail.test');
  assert.deepEqual(validateSettings(base, SETTINGS, NOW), {});
  assert.equal(validateSettings({ ...base, firstClass: '0' }, SETTINGS, NOW).firstClass, undefined, '0 means none');
  assert.ok(validateSettings({ ...base, firstClass: '-1' }, SETTINGS, NOW).firstClass);
  assert.ok(validateSettings({ ...base, firstClass: '2.5' }, SETTINGS, NOW).firstClass);
  assert.ok(validateSettings({ ...base, firstClass: '' }, SETTINGS, NOW).firstClass);
  assert.match(validateSettings({ ...base, domains: 'ok.test, nope' }, SETTINGS, NOW).domains, /Not a domain: nope/);
  assert.equal(
    validateSettings({ ...base, domains: '' }, SETTINGS, NOW).domains,
    undefined,
    'an empty list is allowed'
  );
  const sparse = { ...SETTINGS, first_class_set_scripts: undefined, blocked_domains: undefined };
  assert.equal(
    validateSettings(settingsToForm(sparse), sparse, NOW).firstClass,
    undefined,
    'untouched and blank is fine'
  );
  assert.ok(validateSettings({ ...settingsToForm(sparse), firstClass: 'x' }, sparse, NOW).firstClass);
});

test('a save sends the first class set and the domains only when they changed', () => {
  const base = settingsToForm(SETTINGS);
  assert.deepEqual(settingsToBody(base, SETTINGS, 'No change'), { reason: 'No change' });
  const first = settingsToBody({ ...base, firstClass: '40' }, SETTINGS, 'A bigger first class set');
  assert.deepEqual(first, { reason: 'A bigger first class set', first_class_set_scripts: 40 });
  const zero = settingsToBody({ ...base, firstClass: '0' }, SETTINGS, 'No first class set now');
  assert.equal(zero.first_class_set_scripts, 0);
  const added = settingsToBody(
    { ...base, domains: `${base.domains}\n  Guerrillamail.test  ` },
    SETTINGS,
    'Seen in the sign-ups'
  );
  assert.deepEqual(added.blocked_domains, ['mailinator.com', 'tempmail.test', 'guerrillamail.test']);
  const emptied = settingsToBody({ ...base, domains: '' }, SETTINGS, 'Cleared the list');
  assert.deepEqual(emptied.blocked_domains, []);
  // the same domains in another order, case or spacing are no change
  const tidied = { ...base, domains: ' TEMPMAIL.test, mailinator.com ' };
  assert.deepEqual(settingsToBody(tidied, SETTINGS, 'Tidied'), { reason: 'Tidied' });
  assert.deepEqual(changedLabels(tidied, SETTINGS), []);
  assert.deepEqual(changedLabels({ ...base, firstClass: '40', domains: 'x.test' }, SETTINGS), [
    'First class set',
    'Blocked email domains',
  ]);
});
