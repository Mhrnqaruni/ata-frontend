// The plan settings page's rules (Phase 1.53, S6.1; SOT-9, SOT-21.1; L5's final shapes, v1.2): the launch (now or later,
// fixed after), the cut-off, the early-access end as a UK day, the support contact, trial ceilings shaped like limits,
// credits listed from what the server holds, what a save sends, and the settings shown but not changed here.
// Area: owner
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CREDIT_WORDS,
  amountProblem,
  amountsChanged,
  checkProblem,
  credit,
  creditRows,
  creditsOn,
  firstClassSetInForce,
  launchState,
  otherSettings,
  parseDomains,
  settingsAsked,
  settingsChanged,
  settingsToBody,
  settingsToForm,
  sinceWords,
  supportValue,
  validateSettings,
  wholeOf,
} from '../src/areas/owner/billing/settingsRules.js';
import { STARTED_WORDS, countNote, settingsConfirmation } from '../src/areas/owner/billing/changeWords.js';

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
  assert.equal(settingsChanged(form, SETTINGS), false);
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
  assert.equal(credit('12'), 12);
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
  assert.deepEqual(Object.keys(settingsAsked({ ...base, support: 'help@mst.co.uk', pages: '5' }, SETTINGS)), [
    'support_contact',
    'pages_per_script',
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
    { ...base, credits: { ...base.credits, script: '12', other: '2' } },
    SETTINGS,
    'Costs moved'
  );
  assert.deepEqual(body.credits_per_unit, { script: 12, other: 2 });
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
  assert.equal(settingsChanged(tidied, SETTINGS), false);
  assert.deepEqual(Object.keys(settingsAsked({ ...base, firstClass: '40', domains: 'x.test' }, SETTINGS)), [
    'first_class_set_scripts',
    'blocked_domains',
  ]);
});

// Phase 1.62 (SOT-2, SOT-13.5 B): the credit amounts, whole-number costs and the organization trial's seats.
const AMOUNTS = {
  teacher_free: 500,
  teacher_pro: 8000,
  department: 8000,
  school: 8000,
  custom: 8000,
  early_access: 8000,
  trial: 2000,
  org_trial: 2000,
};
const ON = { ...SETTINGS, org_trial_seats: 5, credits_since: '2026-12-08T01:12:00Z', credit_amounts: AMOUNTS };

test('the amounts start at the values in force with their commas, and the first class set is never blank (D16)', () => {
  const form = settingsToForm(ON);
  assert.equal(form.amounts.teacher_pro, '8,000');
  assert.equal(form.amounts.teacher_free, '500');
  assert.equal(form.amounts.first_class_set, '300', 'scripts × the script cost while the key is missing');
  assert.equal(firstClassSetInForce(ON), 300);
  const stored = { ...ON, credit_amounts: { ...AMOUNTS, first_class_set: 250 } };
  assert.equal(settingsToForm(stored).amounts.first_class_set, '250');
  assert.deepEqual(validateSettings(form, ON, NOW), {});
  assert.equal(creditsOn(ON), true);
  assert.equal(creditsOn(SETTINGS), false);
  assert.equal(creditsOn({ credit_amounts: { first_class_set: 300 } }), false, 'the first class set alone is not on');
  assert.equal(sinceWords(ON), 'On since 8 Dec 2026');
  assert.equal(sinceWords(SETTINGS), '', 'credits off: no "On since"');
});

test('an amount is a whole number from 0 to 1,000,000, commas and spaces dropped, and a blank is refused (D13)', () => {
  const base = settingsToForm(ON);
  const problem = (value) =>
    validateSettings({ ...base, amounts: { ...base.amounts, school: value } }, ON, NOW)['amount.school'];
  assert.equal(problem(''), 'Enter a whole number of credits.');
  assert.equal(problem('7,999.5'), 'Use a whole number from 0 to 1,000,000.');
  assert.equal(problem('-1'), 'Use a whole number from 0 to 1,000,000.');
  assert.equal(problem('1,000,001'), 'Use a whole number from 0 to 1,000,000.');
  assert.equal(problem('ten'), 'Use a whole number from 0 to 1,000,000.');
  assert.equal(problem('0'), undefined, '0 is allowed');
  assert.equal(problem('9,000'), undefined, 'QA Q25');
  assert.equal(problem(' 9 000 '), undefined);
  assert.equal(amountProblem('1,000,000'), '');
  assert.equal(wholeOf('9,000'), 9000);
});

test('key missing, change only the support contact: no amounts are sent (QA Q1, SOT-12 #12)', () => {
  const base = settingsToForm(ON);
  const body = settingsToBody({ ...base, support: 'help@mst.co.uk' }, ON, 'New contact');
  assert.deepEqual(body, { reason: 'New contact', support_contact: 'mailto:help@mst.co.uk' });
  assert.equal(amountsChanged(base, ON), false);
  const typed = { ...base, amounts: { ...base.amounts, teacher_pro: '8000' } };
  assert.equal(amountsChanged(typed, ON), false, 'the same amount typed without its comma is no change');
});

test('an amount that changes sends the whole map, all nine keys, with the first class set in force (SOT-12 #1)', () => {
  const base = settingsToForm(ON);
  const body = settingsToBody({ ...base, amounts: { ...base.amounts, school: '9,000' } }, ON, 'School gets more');
  assert.deepEqual(body.credit_amounts, { ...AMOUNTS, school: 9000, first_class_set: 300 });
  assert.equal(Object.keys(body.credit_amounts).length, 9);
  const first = settingsToBody({ ...base, amounts: { ...base.amounts, first_class_set: '200' } }, ON, 'Smaller');
  assert.deepEqual(first.credit_amounts, { ...AMOUNTS, first_class_set: 200 });
  const asked = settingsAsked({ ...base, amounts: { ...base.amounts, school: '9,000' } }, ON);
  assert.deepEqual(Object.keys(asked), ['credit_amounts']);
});

test('while credits are off, the amounts are neither checked nor sent, and the costs still save (D17, QA Q2)', () => {
  const off = { ...SETTINGS, credit_amounts: {} };
  const base = settingsToForm(off);
  assert.equal(creditsOn(off), false);
  assert.deepEqual(validateSettings({ ...base, amounts: { ...base.amounts, school: '' } }, off, NOW), {});
  const body = settingsToBody(
    { ...base, amounts: { ...base.amounts, school: '9000' }, credits: { ...base.credits, script: '12' } },
    off,
    'Costs moved'
  );
  assert.equal('credit_amounts' in body, false);
  assert.deepEqual(body.credits_per_unit, { script: 12 });
});

test('a cost is a whole number from 0 to 1,000, as the server takes it, commas dropped (QA Q3, Q25)', () => {
  assert.equal(credit('1,000'), 1000);
  assert.equal(credit('0'), 0);
  assert.equal(credit('0.5'), undefined);
  assert.equal(credit('1500'), undefined);
  const base = settingsToForm(ON);
  const problem = (value) =>
    validateSettings({ ...base, credits: { ...base.credits, script: value } }, ON, NOW)['credits.script'];
  assert.equal(problem('0.5'), 'Use a whole number from 0 to 1,000.');
  assert.equal(problem('1,001'), 'Use a whole number from 0 to 1,000.');
  assert.equal(problem(''), 'Use a whole number from 0 to 1,000.');
  assert.equal(problem('1,000'), undefined);
  assert.equal(settingsToForm({ ...ON, credits_per_unit: { script: '1000.00' } }).credits.script, '1,000');
});

test('Organization trial seats: a whole number from 1 to 5,000, sent only when it changes (R5)', () => {
  const base = settingsToForm(ON);
  assert.equal(base.trialSeats, '5');
  const problem = (value) => validateSettings({ ...base, trialSeats: value }, ON, NOW).trialSeats;
  assert.equal(problem('0'), 'Use a whole number from 1 to 5,000.');
  assert.equal(problem('5,001'), 'Use a whole number from 1 to 5,000.');
  assert.equal(problem(''), 'Use a whole number from 1 to 5,000.');
  assert.equal(problem('12'), undefined);
  assert.deepEqual(settingsToBody({ ...base, trialSeats: '12' }, ON, 'Bigger trials'), {
    reason: 'Bigger trials',
    org_trial_seats: 12,
  });
  assert.deepEqual(settingsToBody(base, ON, 'No change'), { reason: 'No change' });
  // a server without the setting yet: untouched and blank is no problem, and nothing is sent
  assert.equal(validateSettings(settingsToForm(SETTINGS), SETTINGS, NOW).trialSeats, undefined);
  assert.equal('org_trial_seats' in settingsToBody(settingsToForm(SETTINGS), SETTINGS, 'Why'), false);
});

test("the Credits card's words: the note's one line, the fold and the credits-off line (design §5)", () => {
  assert.equal(CREDIT_WORDS.note, "Changes apply at once. Before you save, you'll see who a lower amount affects.");
  assert.equal(CREDIT_WORDS.fold, 'Used only while credits are off: trial daily limits, first class set (scripts)');
  assert.match(CREDIT_WORDS.off, /^Credits are off: each plan's per-action limits apply\./);
});

// Phase 1.62 S6b (SOT-3, design §3.2): the confirmation from the preview, and a refusal beside Save.
const RUNNING = " It applies at once to running trials you haven't extended or restarted.";
const amountsChange = (before, after) => ({ setting: 'credit_amounts', before, after });

test("a lower amount's count reads in SOT-3's words, the first sentence apart for the warn colour", () => {
  assert.deepEqual(countNote({ key: 'teacher_pro', now: 5000, period: 'month', teachers: 3 }), {
    warn: '3 teachers have already used 5,000 credits or more this month.',
    text: ` Unless they have extra credits, they can't start new AI work until next month. ${STARTED_WORDS}`,
  });
  assert.equal(
    STARTED_WORDS,
    'Work that has already started finishes, except a Quick assessment, which may pause at its last check with nothing lost.'
  );
  assert.equal(
    countNote({ key: 'school', now: 5000, period: 'month', teachers: 1 }).warn,
    '1 teacher has already used 5,000 credits or more this month.'
  );
  assert.deepEqual(countNote({ key: 'org_trial', now: 1500, period: 'trial', teachers: 2 }), {
    warn: "2 teachers have already used 1,500 or more of their trial's credits.",
    text: " Unless they have extra credits, they can't start new AI work before their trial ends.",
  });
  assert.equal(
    countNote({ key: 'teacher_free', now: 300, period: 'month', teachers: 4 }).text.split('.')[0],
    " Unless they have extra credits or some of their first class set left, they can't start new AI work until next month"
  );
  assert.deepEqual(countNote({ key: 'teacher_pro', now: 5000, period: 'month', teachers: 0 }), {
    warn: '',
    text: 'Nobody has used 5,000 credits this month yet.',
  });
  assert.equal(
    countNote({ key: 'trial', now: 1500, period: 'trial', teachers: 0 }).text,
    'Nobody on a trial has used 1,500 credits yet.'
  );
  // an amount of 1 reads "1 credit" (QA-162-2)
  assert.equal(
    countNote({ key: 'teacher_pro', now: 1, period: 'month', teachers: 2 }).warn,
    '2 teachers have already used 1 credit or more this month.'
  );
  assert.equal(
    countNote({ key: 'teacher_pro', now: 1, period: 'month', teachers: 0 }).text,
    'Nobody has used 1 credit this month yet.'
  );
  assert.equal(
    countNote({ key: 'trial', now: 1, period: 'trial', teachers: 0 }).text,
    'Nobody on a trial has used 1 credit yet.'
  );
});

test('a new amount of 0 needs no count: everyone on it is affected, in its own words (QA Q24)', () => {
  assert.deepEqual(countNote({ key: 'teacher_free', now: 0, period: 'month', teachers: null }), {
    warn: "While it's 0, no teacher on Teacher Free can start new AI work, unless they have extra credits or some of their first class set left.",
    text: '',
  });
  assert.equal(
    countNote({ key: 'school', now: 0, period: 'month', teachers: null }).warn,
    "While it's 0, no teacher on School can start new AI work, unless they have extra credits."
  );
});

test('the confirmation shows every line, each lower amount with its count, and nothing under a higher one', () => {
  const before = { ...AMOUNTS, first_class_set: 300 };
  const after = { ...before, teacher_pro: 5000, school: 9000, org_trial: 1500, first_class_set: 200, teacher_free: 0 };
  const affected = [
    { key: 'teacher_free', was: 500, now: 0, period: 'month', teachers: null },
    { key: 'teacher_pro', was: 8000, now: 5000, period: 'month', teachers: 3 },
    { key: 'org_trial', was: 2000, now: 1500, period: 'trial', teachers: 0 },
  ];
  const blocks = settingsConfirmation({ changes: [amountsChange(before, after)], affected }, null, NOW);
  assert.deepEqual(
    blocks.map((block) => block.line),
    [
      'Teacher Free: 500 → 0 credits a month',
      'Teacher Pro: 8,000 → 5,000 credits a month',
      'First class set: 300 → 200 credits, once',
      'School: 8,000 → 9,000 credits a month for each teacher',
      'Organization trial: 2,000 → 1,500 credits for the trial, for each teacher',
    ],
    'every line, never "and N more"'
  );
  const notes = Object.fromEntries(blocks.map((block) => [block.line.split(':')[0], block.notes]));
  assert.match(notes['Teacher Free'][0].warn, /^While it's 0, no teacher on Teacher Free/);
  assert.equal(notes['Teacher Pro'][0].warn, '3 teachers have already used 5,000 credits or more this month.');
  assert.deepEqual(notes['First class set'], [
    { warn: '', text: "It applies at once to Free teachers who haven't used theirs up." },
  ]);
  assert.deepEqual(notes.School, [], 'a change that affects nobody has no second line');
  assert.deepEqual(notes['Organization trial'], [{ warn: '', text: 'Nobody on a trial has used 1,500 credits yet.' }]);
});

test('when only the count failed, the lines show with "Couldn\'t count who this affects." (QA Q23)', () => {
  const after = { ...AMOUNTS, teacher_pro: 5000, school: 9000, department: 0 };
  const blocks = settingsConfirmation({ changes: [amountsChange(AMOUNTS, after)], affected: null }, null, NOW);
  const notes = Object.fromEntries(blocks.map((block) => [block.line.split(':')[0], block.notes]));
  assert.deepEqual(notes['Teacher Pro'], [{ warn: '', text: "Couldn't count who this affects." }]);
  assert.deepEqual(notes.School, []);
  assert.match(notes.Department[0].warn, /^While it's 0, no teacher on Department/, '0 needs no count');
});

test("a value the preview sends bare or wrapped reads the same, and the cost lines end with D15's sentence once", () => {
  const costs = {
    setting: 'credits_per_unit',
    before: { script: 10, other: 1 },
    after: { script: 12, other: 2 },
  };
  const blocks = settingsConfirmation({ changes: [costs], affected: [] }, null, NOW);
  assert.deepEqual(
    blocks.map((block) => block.line),
    ['Credits per action · Marked script: 10 → 12 credits', 'Credits per action · Other AI action: 1 → 2 credits']
  );
  assert.deepEqual(blocks[0].notes, []);
  assert.deepEqual(blocks[1].notes, [{ warn: '', text: STARTED_WORDS }]);
  const bare = { setting: 'org_trial_seats', before: 5, after: 12 };
  const wrapped = { setting: 'org_trial_seats', before: { org_trial_seats: 5 }, after: { org_trial_seats: 12 } };
  const lines = (change) => settingsConfirmation({ changes: [change], affected: [] }, null, NOW);
  assert.deepEqual(lines(bare), [{ line: 'Organization trial seats: 5 → 12 seats', notes: [] }]);
  assert.deepEqual(lines(wrapped), lines(bare));
  assert.deepEqual(settingsConfirmation(null), [], 'no preview, no lines');
});

test('a trial length reaches running trials: the teacher trial shorter or longer, and organizations made before launch (D21)', () => {
  const trial = (setting, was, now, launchAt = null) =>
    settingsConfirmation({ changes: [{ setting, before: was, after: now }], affected: [] }, launchAt, NOW)[0];
  assert.deepEqual(trial('trial_days_personal', 30, 21), {
    line: 'Teacher trial: 30 days → 21 days',
    notes: [{ warn: 'Trials already past day 21 end now.', text: RUNNING }],
  });
  assert.deepEqual(trial('trial_days_personal', 30, 45).notes, [
    { warn: '', text: `Trials that ended in the last 15 days start again, until day 45.${RUNNING}` },
  ]);
  assert.match(trial('trial_days_personal', 30, 31).notes[0].text, /^Trials that ended in the last 1 day start/);
  const launch = '2026-11-10T09:00:00Z';
  assert.deepEqual(trial('trial_days_org', 30, 21, launch).notes, [
    { warn: '', text: 'Organizations made before launch: their trial now ends on 1 Dec.' },
  ]);
  assert.deepEqual(trial('trial_days_org', 30, 7, launch).notes, [
    { warn: 'Organizations made before launch: their trial ends now.', text: '' },
  ]);
  assert.deepEqual(trial('trial_days_org', 30, 45).notes, [], 'not launched: no organization line');
});

test("Save's problem beside the button: a refusal in the server's words, anything else Couldn't check (QA Q26)", () => {
  const refused = (detail) => ({ response: { status: 422, data: { detail } } });
  assert.equal(
    checkProblem(refused('Organization trial seats must be 1 to 5,000.')),
    'Organization trial seats must be 1 to 5,000.'
  );
  assert.equal(checkProblem(refused([{ msg: 'Value error, Too many seats' }])), 'Too many seats');
  assert.equal(checkProblem(refused(undefined)), "Couldn't check this change. Try again.");
  const launched = { response: { status: 409, data: { detail: 'The launch date has arrived.' } } };
  assert.equal(checkProblem(launched), 'The launch date has arrived.', 'a launch that has arrived (LaunchFixed)');
  assert.equal(
    checkProblem({ response: { status: 500, data: { detail: 'Boom' } } }),
    "Couldn't check this change. Try again."
  );
  assert.equal(checkProblem(new Error('Network Error')), "Couldn't check this change. Try again.");
});

test('the preview asks with the save body minus the reason, and Save stays off with nothing to send (SOT-10)', () => {
  const base = settingsToForm(ON);
  const form = { ...base, trialPersonal: '21', amounts: { ...base.amounts, teacher_pro: '5,000' } };
  const asked = settingsAsked(form, ON);
  assert.equal('reason' in asked, false);
  assert.deepEqual(settingsToBody(form, ON, 'Why'), { reason: 'Why', ...asked });
  assert.equal(asked.trial_days_personal, 21);
  assert.equal(asked.credit_amounts.teacher_pro, 5000);
  assert.equal(settingsChanged(base, ON), false);
  assert.equal(settingsChanged(form, ON), true);
});
