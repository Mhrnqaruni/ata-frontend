// The owner's Vouchers tab (Phase 1.67, S5.1; design.md §3.6–3.8, §5.3; SOT-5.1, 5.2): New voucher's defaults, checks,
// body and summary, Edit's rules, a refusal beside its field, and the list's and page's words.
// Area: owner
import test from 'node:test';
import assert from 'node:assert/strict';
import { changeLink } from '../src/areas/owner/billing/links.js';
import { lastUkDay } from '../src/areas/owner/billing/ukTime.js';
import {
  ALPHABET,
  addDays,
  changedVoucher,
  codeShape,
  editBody,
  editProblems,
  editValues,
  makeBody,
  makeSummary,
  newVoucherValues,
  refusalOf,
  startProblem,
  ukToday,
  voucherProblems,
} from '../src/areas/owner/vouchers/voucherRules.js';
import {
  EDIT,
  FORM,
  STATE_WORDS,
  SWITCH_OFF,
  forFact,
  forLine,
  givesFact,
  givesLine,
  maskCode,
  readyMessage,
  endDateWords,
  usedWords,
} from '../src/areas/owner/vouchers/voucherWords.js';

const TODAY = '2026-12-14';
const NOW = new Date('2026-12-14T12:00:00Z');
const included = (code) => ({ department: 5, school: 30 })[code] ?? null;
const voucher = {
  id: 'v-1',
  code: 'MPSK7Q2X',
  kind: 'personal',
  plan_code: 'teacher_pro',
  plan_name: 'Teacher Pro',
  days: 30,
  seats: null,
  max_uses: 10,
  uses: 3,
  use_by: '2026-12-31',
  note: 'Pilot school',
  on: true,
  state: 'usable',
};

test("New voucher starts with SOT-5.1's defaults, so one press makes Teacher Pro for 30 days", () => {
  const values = newVoucherValues(NOW);
  assert.deepEqual(voucherProblems(values, TODAY), {}, 'every field starts valid');
  assert.deepEqual(makeBody(values), {
    length: 8,
    start: null,
    kind: 'personal',
    plan_code: 'teacher_pro',
    days: 30,
    seats: null,
    max_uses: 1,
    use_by: '2027-01-13',
    note: null,
  });
  assert.equal(makeSummary(values, TODAY), 'Gives Teacher Pro for 30 days · 1 use · use by 13 Jan 2027');
});

test('today is the UK day, and days add across a month and a year', () => {
  assert.equal(ukToday(new Date('2026-12-14T23:30:00Z')), '2026-12-14', 'winter: UK time is UTC');
  assert.equal(ukToday(new Date('2026-07-01T23:30:00Z')), '2026-07-02', 'summer: UK time is an hour ahead');
  assert.equal(addDays('2026-12-14', 30), '2027-01-13');
  assert.equal(addDays('2028-02-28', 1), '2028-02-29');
});

test('an organisation plan fills Seats with its included seats, and Other keeps the last length', () => {
  let values = changedVoucher(newVoucherValues(NOW), 'gives', 'department', included);
  assert.equal(values.seats, '5');
  values = changedVoucher(values, 'gives', 'school', included);
  assert.equal(values.seats, '30');
  const body = makeBody(changedVoucher(values, 'uses', '10'));
  assert.equal(body.kind, 'organization');
  assert.equal(body.plan_code, 'school');
  assert.equal(body.seats, 30);
  assert.equal(changedVoucher(values, 'gives', 'teacher_pro', included).seats, '', 'Personal has no seats');
  assert.equal(changedVoucher(values, 'gives', 'department').seats, '', 'plans not read yet: the owner types them');
  values = changedVoucher(values, 'period', '7');
  assert.equal(values.days, '7');
  values = changedVoucher(values, 'period', 'other');
  assert.equal(values.days, '7', 'Other opens on the last length chosen');
  assert.equal(makeBody(changedVoucher(values, 'days', '45')).days, 45);
});

test("each field's problem is design §5.3's sentence", () => {
  const base = newVoucherValues(NOW);
  const problems = (changes) => voucherProblems({ ...base, ...changes }, TODAY);
  for (const days of ['', '0', '731', '1.5', 'ten']) {
    assert.equal(problems({ period: 'other', days }).days, FORM.daysProblem, days);
  }
  assert.deepEqual(problems({ period: 'other', days: '730' }), {});
  for (const uses of ['', '0', '10001']) assert.equal(problems({ uses }).uses, FORM.usesProblem, uses);
  assert.equal(problems({ gives: 'department', seats: '0' }).seats, FORM.seatsProblem);
  assert.equal(problems({ gives: 'school', seats: '501' }).seats, FORM.seatsProblem);
  assert.equal(problems({ gives: 'school', seats: '' }).seats, FORM.seatsProblem);
  assert.equal(problems({ useBy: '2026-12-13' }).useBy, 'Choose today or a later date, or leave it empty.');
  assert.deepEqual(problems({ useBy: TODAY }), {}, 'today is allowed');
  assert.deepEqual(problems({ useBy: '' }), {}, 'empty is no end date');
});

test('a typed start leaves 5 random characters and uses only the 30 symbols (D14)', () => {
  assert.equal(ALPHABET.length, 30);
  assert.equal(/[0O1ILU]/.test(ALPHABET), false);
  assert.equal(startProblem('mps', '8'), '', 'lower case is upper-cased');
  assert.equal(startProblem('MPSX', '8'), 'Use up to 3 letters or digits.');
  assert.equal(startProblem('MP', '6'), 'Use up to 1 letter or digit.');
  assert.equal(startProblem('M-', '8'), 'Use up to 3 letters or digits.');
  assert.equal(startProblem('MO', '8'), "Codes don't use 0, O, 1, I, L or U, so they can't be misread.");
  assert.equal(startProblem('A1', '7'), FORM.startMisread);
  assert.equal(makeBody({ ...newVoucherValues(NOW), start: ' mps ' }).start, 'MPS');
});

test("the code's shape shows the typed start, then a dot for each random character", () => {
  assert.equal(codeShape('mps', '8'), 'MPS•••••');
  assert.equal(codeShape('', '6'), '••••••');
  assert.equal(codeShape('K', '7'), 'K••••••');
});

test('the summary names the plan, the days, the seats, the uses and the use-by date', () => {
  const values = {
    ...newVoucherValues(NOW),
    gives: 'department',
    seats: '5',
    period: '7',
    days: '7',
    uses: '10',
    useBy: '',
    note: '  ',
  };
  assert.equal(
    makeSummary(values, TODAY),
    'Gives the Department plan for 7 days, with 5 seats · 10 uses · no end date'
  );
  assert.equal(makeBody(values).note, null, 'a blank note is null');
  assert.equal(makeBody(values).use_by, null, 'no end date');
  assert.equal(
    makeSummary({ ...values, period: '1', days: '1', seats: '1', uses: '1' }, TODAY).includes('1 day,'),
    true
  );
  assert.equal(makeSummary({ ...values, uses: '0' }, TODAY), null, 'no summary while a field has a problem');
});

test("a refusal goes beside its field: VOUCHER_FORM_INVALID's own sentence, or the start's", () => {
  const refused = (data) => ({ response: { status: 422, data } });
  const values = newVoucherValues(NOW);
  assert.deepEqual(
    refusalOf(refused({ code: 'VOUCHER_FORM_INVALID', field: 'max_uses', detail: 'Uses must be 1 or more.' }), values),
    { field: 'uses', text: 'Uses must be 1 or more.' }
  );
  assert.deepEqual(
    refusalOf(refused({ code: 'VOUCHER_FORM_INVALID', field: 'use_by', detail: FORM.endDateProblem }), values),
    { field: 'useBy', text: FORM.endDateProblem }
  );
  assert.deepEqual(refusalOf(refused({ code: 'VOUCHER_START_INVALID', most: 3, alphabet: ALPHABET }), values), {
    field: 'start',
    text: 'Use up to 3 letters or digits.',
  });
  assert.equal(refusalOf(refused({ code: 'VOUCHER_FORM_INVALID', field: 'plan_code', detail: 'x' }), values), null);
  assert.equal(
    refusalOf(refused({ detail: [{ msg: 'Field required' }] }), values),
    null,
    "Pydantic's goes in the dialog"
  );
  assert.equal(refusalOf(new Error('Network Error'), values), null);
});

test('Edit: uses never below the uses so far, a use-by date checked only when it changes, and only changes sent', () => {
  const values = editValues(voucher);
  assert.deepEqual(values, { uses: '10', useBy: '2026-12-31' });
  assert.deepEqual(editProblems(values, voucher, TODAY), {});
  assert.deepEqual(editBody(values, voucher), {}, 'nothing changed');
  assert.equal(editProblems({ ...values, uses: '2' }, voucher, TODAY).uses, EDIT.fewer(3));
  assert.equal(EDIT.fewer(3), "It's been used 3 times, so it can't be fewer than 3.");
  assert.equal(EDIT.fewer(1), "It's been used once, so it can't be fewer than 1.");
  assert.equal(editProblems({ ...values, uses: '0' }, voucher, TODAY).uses, EDIT.fewer(3), "the server's order");
  assert.equal(editProblems({ ...values, uses: '' }, voucher, TODAY).uses, FORM.usesProblem);
  const past = { ...voucher, use_by: '2026-12-01', state: 'expired' };
  assert.deepEqual(editProblems({ uses: '20', useBy: '2026-12-01' }, past, TODAY), {}, 'its own past date stays');
  assert.deepEqual(editBody({ uses: '20', useBy: '2026-12-01' }, past), { max_uses: 20 });
  assert.equal(editProblems({ ...values, useBy: '2026-12-10' }, voucher, TODAY).useBy, FORM.endDateProblem);
  assert.deepEqual(editBody({ ...values, useBy: '' }, voucher), { use_by: null }, 'emptied: no end date');
  assert.deepEqual(editBody({ ...values, useBy: '2027-02-01' }, voucher), { use_by: '2027-02-01' });
});

test("the list's and the page's words", () => {
  assert.deepEqual(Object.values(STATE_WORDS), ['Can be used', 'Switched off', 'Used up', 'Past its date']);
  assert.equal(givesLine(voucher), 'Teacher Pro · 30 days');
  assert.equal(forLine(voucher), 'Personal');
  const org = { ...voucher, kind: 'organization', plan_name: 'Department', days: 1, seats: 5 };
  assert.equal(givesLine(org), 'Department · 1 day');
  assert.equal(forLine(org), 'Organisation · 5 seats');
  assert.equal(forLine({ ...org, seats: 1 }), 'Organisation · 1 seat');
  assert.equal(givesFact(org), 'Department · 1 day · 5 seats');
  assert.equal(forFact(org), 'Organisation');
  assert.equal(usedWords({ uses: 3, max_uses: 10 }), '3 of 10');
  assert.equal(usedWords({ uses: 1000, max_uses: 10000 }), '1,000 of 10,000');
  assert.equal(endDateWords('2026-12-31'), '31 Dec 2026', 'always with its year');
  assert.equal(endDateWords(null), 'No end date');
  assert.equal(maskCode('MPSK7Q2X'), 'MP******');
});

test('the ready message gives the code, its link and its use-by date (SOT-5.3)', () => {
  assert.equal(
    readyMessage({ code: 'ABCD2345', use_by: '2026-12-31' }, 'https://app.mysmartteach.com'),
    "Here's your MySmartTeach voucher: ABCD2345. Use it at https://app.mysmartteach.com/plans#voucher=ABCD2345 by 31 Dec 2026."
  );
  assert.equal(
    readyMessage({ code: 'ABCD2345', use_by: null }, 'http://localhost:5191'),
    "Here's your MySmartTeach voucher: ABCD2345. Use it at http://localhost:5191/plans#voucher=ABCD2345."
  );
});

test('Switch off says what it keeps, and that unsent emails go', () => {
  assert.equal(SWITCH_OFF.title('MPSK7Q2X'), 'Switch off MPSK7Q2X?');
  assert.equal(SWITCH_OFF.body(false).endsWith("To end someone's access, use End access."), true);
  assert.equal(SWITCH_OFF.body(true).endsWith('Emails not sent yet are cancelled.'), true);
});

test("an owner change to a voucher opens the voucher's page", () => {
  assert.equal(changeLink({ target_kind: 'voucher', target_id: 'v-1' }), '/owner/vouchers/v-1');
  assert.equal(changeLink({ target_kind: 'plan', target_id: 'school' }), '/owner/plans/school');
});

test("a use's Given until is its last day, the day before its end (QA Q-S5-1)", () => {
  const now = new Date('2026-12-14T12:00:00Z');
  assert.equal(lastUkDay('2027-01-21T00:00:00Z', now), '20 Jan 2027');
  assert.equal(lastUkDay('2027-06-20T23:00:00Z', now), '20 Jun 2027'); // 00:00 on 21 June, UK summer time
  assert.equal(lastUkDay(null, now), '—');
});
