// The New voucher and Edit forms (Phase 1.67, SOT-5.1–5.2, design.md §3.7–3.8): the choices and their defaults, each
// field's problem in design §5.3's words, the bodies the API takes, and a server refusal placed beside its field.
// Area: owner

import { planLabel } from '../billing/billingWords.js';
import { whole } from '../billing/planRules.js';
import { EDIT, FORM, summaryLine } from './voucherWords.js';

// The backend's own rules (vouchers/services/codes.py, vouchers/models.py): 30 symbols, with no 0, O, 1, I, L or U,
// and a typed start that leaves at least 5 random characters.
export const ALPHABET = 'ABCDEFGHJKMNPQRSTVWXYZ23456789';
export const MAX_DAYS = 730;
export const MAX_USES = 10000;
export const MAX_SEATS = 500;
const RANDOM_AT_LEAST = 5;
const USE_BY_DAYS = 30; // the default use-by date is 30 days from today (SOT-5.1)

// "Gives": one choice sets both the kind and the plan (D8).
export const GIVES = [
  { value: 'teacher_pro', kind: 'personal', label: FORM.givesPro },
  { value: 'department', kind: 'organization', label: FORM.givesDepartment },
  { value: 'school', kind: 'organization', label: FORM.givesSchool },
];
// "For how long": 1 month is 30 days, and the default (SOT-5.1, QA Q33).
export const PERIODS = [
  { value: '1', label: '1 day' },
  { value: '7', label: '1 week' },
  { value: '30', label: '1 month' },
  { value: 'other', label: 'Other' },
];
export const CODE_LENGTHS = ['6', '7', '8'];

export const kindOf = (gives) => GIVES.find((choice) => choice.value === gives)?.kind ?? 'personal';
export const forOrganisation = (values) => kindOf(values.gives) === 'organization';
export const startMost = (codeLength) => Number(codeLength) - RANDOM_AT_LEAST;
export const cleanStart = (start) =>
  String(start ?? '')
    .trim()
    .toUpperCase();

// Today in UK time, "2026-12-14": a use-by date is a UK day (SOT-5.1).
const UK_DAY = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Europe/London',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
export function ukToday(now = new Date()) {
  const part = Object.fromEntries(UK_DAY.formatToParts(now).map(({ type, value }) => [type, value]));
  return `${part.year}-${part.month}-${part.day}`;
}

// A day some days on: "2026-12-14" and 30 give "2027-01-13".
export function addDays(day, n) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + n);
  return date.toISOString().slice(0, 10);
}

// SOT-5.1's defaults, so one press of "Make voucher" makes one: Teacher Pro, 1 month, 1 use, use by 30 days from today,
// and an 8-character code with no typed start.
export function newVoucherValues(now = new Date()) {
  return {
    gives: 'teacher_pro',
    period: '30',
    days: '30',
    seats: '',
    uses: '1',
    useBy: addDays(ukToday(now), USE_BY_DAYS),
    codeLength: '8',
    start: '',
    note: '',
  };
}

// The form after one field changes. Choosing an organisation plan fills Seats with that plan's included seats (QA Q57),
// and a period other than Other sets the days, so "Other" opens on the last length chosen.
export function changedVoucher(values, key, value, includedSeats = () => null) {
  const next = { ...values, [key]: value };
  if (key === 'gives') next.seats = kindOf(value) === 'organization' ? String(includedSeats(value) ?? '') : '';
  if (key === 'period' && value !== 'other') next.days = value;
  return next;
}

export const daysOf = (values) => (values.period === 'other' ? whole(values.days) : Number(values.period));

const inRange = (n, most) => Number.isInteger(n) && n >= 1 && n <= most;

// A use-by date is empty (no end date), or today or later in UK time.
function endDateProblem(useBy, today) {
  if (!useBy) return '';
  return /^\d{4}-\d\d-\d\d$/.test(useBy) && useBy >= today ? '' : FORM.endDateProblem;
}

// A typed start: letters and digits, at most the length less 5, from the code's 30 symbols (D14).
export function startProblem(start, codeLength) {
  const typed = cleanStart(start);
  const most = startMost(codeLength);
  if (!typed) return '';
  if (typed.length > most || /[^A-Z0-9]/.test(typed)) return FORM.startLong(most);
  return [...typed].every((symbol) => ALPHABET.includes(symbol)) ? '' : FORM.startMisread;
}

// Each field's problem, by its key; an empty object when the voucher can be made.
export function voucherProblems(values, today) {
  const problems = {};
  if (!inRange(daysOf(values), MAX_DAYS)) problems.days = FORM.daysProblem;
  if (!inRange(whole(values.uses), MAX_USES)) problems.uses = FORM.usesProblem;
  if (forOrganisation(values) && !inRange(whole(values.seats), MAX_SEATS)) problems.seats = FORM.seatsProblem;
  const useBy = endDateProblem(values.useBy, today);
  if (useBy) problems.useBy = useBy;
  const start = startProblem(values.start, values.codeLength);
  if (start) problems.start = start;
  return problems;
}

// The code's shape under Length and Start: "MPS•••••" for 8 with MPS typed.
export function codeShape(start, codeLength) {
  const typed = cleanStart(start).slice(0, Number(codeLength));
  return typed + '•'.repeat(Number(codeLength) - typed.length);
}

// POST /api/owner/vouchers's body (SOT-5.1). Every key is sent: a blank start or note is null, and so is the use-by
// date for no end date.
export function makeBody(values) {
  const organisation = forOrganisation(values);
  return {
    length: Number(values.codeLength),
    start: cleanStart(values.start) || null,
    kind: kindOf(values.gives),
    plan_code: values.gives,
    days: daysOf(values),
    seats: organisation ? whole(values.seats) : null,
    max_uses: whole(values.uses),
    use_by: values.useBy || null,
    note: values.note.trim() || null,
  };
}

// The summary box's line, or null while a field has a problem.
export function makeSummary(values, today) {
  if (Object.keys(voucherProblems(values, today)).length) return null;
  const body = makeBody(values);
  return summaryLine({
    plan: planLabel(body.plan_code),
    organisation: body.kind === 'organization',
    seats: body.seats,
    days: body.days,
    uses: body.max_uses,
    useBy: body.use_by,
  });
}

// The server's fields, as the forms name them.
const FIELDS = { days: 'days', max_uses: 'uses', seats: 'seats', use_by: 'useBy', start: 'start' };

// A refusal beside its field: { field, text } for VOUCHER_FORM_INVALID (its detail is design §5.3's sentence) and for
// a start the server refused. Anything else is null, and the dialog shows it under its fields.
export function refusalOf(error, values) {
  const data = error?.response?.data;
  if (data?.code === 'VOUCHER_START_INVALID') {
    const text = startProblem(values.start, values.codeLength) || FORM.startLong(startMost(values.codeLength));
    return { field: 'start', text };
  }
  if (data?.code === 'VOUCHER_FORM_INVALID' && FIELDS[data.field] && typeof data.detail === 'string') {
    return { field: FIELDS[data.field], text: data.detail };
  }
  return null;
}

// Edit starts from the voucher: its uses, and its use-by date or an empty field for none.
export const editValues = (voucher) => ({ uses: String(voucher.max_uses), useBy: voucher.use_by || '' });

// Uses never go below the uses so far (the server's order: that first, then the range). A use-by date is checked only
// when it changes, so a voucher past its date can still have its uses raised.
export function editProblems(values, voucher, today) {
  const problems = {};
  const uses = whole(values.uses);
  if (Number.isInteger(uses) && uses < voucher.uses) problems.uses = EDIT.fewer(voucher.uses);
  else if (!inRange(uses, MAX_USES)) problems.uses = FORM.usesProblem;
  if (values.useBy !== (voucher.use_by || '')) {
    const useBy = endDateProblem(values.useBy, today);
    if (useBy) problems.useBy = useBy;
  }
  return problems;
}

// PATCH's body: only what changed. A use-by date that was there and is now empty is sent as null: no end date.
export function editBody(values, voucher) {
  const body = {};
  const uses = whole(values.uses);
  if (uses !== voucher.max_uses) body.max_uses = uses;
  if (values.useBy !== (voucher.use_by || '')) body.use_by = values.useBy || null;
  return body;
}
