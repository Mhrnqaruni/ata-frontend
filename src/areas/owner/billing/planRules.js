// What the plan pages know without a screen: prices in pounds and pence, a plan as a form and back (an organization
// plan's seats too), what is wrong with a form, and what a save means for the people on the plan (design §3.12, SOT-6).
// Area: owner

import { COSTLY_UNITS, PERIODS, UNITS } from './billingWords.js';
import { nextMonthStart, ukDay } from './ukTime.js';

const text = (value) => (value === null || value === undefined ? '' : String(value));

// A whole number from a field: "" is no limit (null), "300" is 300, anything else is undefined (not a number).
export function whole(value) {
  const t = text(value).trim();
  if (t === '') return null;
  return /^\d{1,9}$/.test(t) ? Number(t) : undefined;
}

// An organization plan's seats (SOT-6): whole numbers from 1 to 5,000, as Set seats and the server take them.
export const MAX_SEATS = 5000;

export const SEAT_WORDS = {
  included: 'What an organization gets when you give it this plan.',
  mostSchool: "The most the organization's admin can add.",
  mostOther: "The most an admin's plan page shows. Admins can't add seats on this plan.",
  blank: 'Set for each organization',
  kept: 'Organizations already on this plan keep their seats.',
  keptHow: 'Organizations already on this plan keep their seats. To change one, use Set seats on its page.',
  trials: "Organization trials use Department's features. Their seats are set in Plan settings.",
  problem: 'Use a whole number from 1 to 5,000.',
  order: "The most seats can't be below the seats included.",
};

// A seat count from a field: "" is blank (null), "30" or "1,200" a number, anything else undefined. Commas and
// spaces are dropped first, because the limit is printed as "5,000".
export function seatCount(value) {
  const t = text(value).replace(/[\s,]/g, '');
  if (t === '') return null;
  if (!/^\d{1,9}$/.test(t)) return undefined;
  const n = Number(t);
  return n >= 1 && n <= MAX_SEATS ? n : undefined;
}

// The help under a seat field. Custom's stay blank until the owner sets them for an organization, and say so.
export function seatHelp(plan, field, blank) {
  if (plan.code === 'custom' && blank) return SEAT_WORDS.blank;
  if (field === 'included') return SEAT_WORDS.included;
  return plan.code === 'school' ? SEAT_WORDS.mostSchool : SEAT_WORDS.mostOther;
}

// A price typed in pounds: "7.99" → 799, "" → null (no price), "£79" → 7900, anything else → undefined.
export function poundsToPence(value) {
  const t = text(value).trim().replace(/^£/, '');
  if (t === '') return null;
  return /^\d{1,6}(\.\d{1,2})?$/.test(t) ? Math.round(Number(t) * 100) : undefined;
}

export const penceToPounds = (pence) => (pence === null || pence === undefined ? '' : (pence / 100).toFixed(2));

// "£7.99", "£79": whole pounds without pence.
export function money(pence) {
  if (pence === null || pence === undefined) return '—';
  const pounds = pence / 100;
  const digits = pence % 100 ? 2 : 0;
  return `£${pounds.toLocaleString('en-GB', { minimumFractionDigits: digits, maximumFractionDigits: 2 })}`;
}

// The plans table's price shown (its other cells are in plansTable.js), and the period a plan is sold for.
export function priceShown(plan) {
  const parts = [];
  if (plan.price_month_pence) parts.push(`${money(plan.price_month_pence)} a month`);
  if (plan.price_year_pence) parts.push(`${money(plan.price_year_pence)} a year`);
  if (plan.extra_seat_year_pence) parts.push(`${money(plan.extra_seat_year_pence)} an extra seat a year`);
  return parts.length ? parts.join(' · ') : 'Free';
}

export function sellingPeriod(plan) {
  const month = Boolean(plan.price_month_pence);
  const year = Boolean(plan.price_year_pence);
  if (month && year) return 'Monthly or yearly';
  return month ? 'Monthly' : year ? 'Yearly' : '—';
}

// Edit plan's empty "Price a month" on a plan sold only by the year (design §3.19, A14) reads "Yearly only", so the
// blank isn't taken for free or unfinished. Undefined while the form has a monthly price, or no yearly one.
export const monthPlaceholder = (form) =>
  !String(form.month ?? '').trim() && String(form.year ?? '').trim() ? 'Yearly only' : undefined;

// An organization plan's seat fields, as text. The server keeps a seat count that is left out, so it can never clear
// one: a field may be blank only if it is blank on the plan now (Custom's, as seeded).
const isBlank = (value) => value === null || value === undefined;
const seatsToForm = (plan) => ({
  included: text(plan.seats_included),
  most: text(plan.seats_max),
  mayBeBlank: { included: isBlank(plan.seats_included), most: isBlank(plan.seats_max) },
});

// A plan as the form holds it: every field is text, as the owner types it. Only an organization plan has seats.
export function planToForm(plan) {
  const limits = plan.limits || {};
  const grid = {};
  for (const { key } of COSTLY_UNITS) {
    grid[key] = { day: text(limits[key]?.day), month: text(limits[key]?.month), total: text(limits[key]?.total) };
  }
  return {
    name: plan.name || '',
    month: penceToPounds(plan.price_month_pence),
    year: penceToPounds(plan.price_year_pence),
    seat: penceToPounds(plan.extra_seat_year_pence),
    seats: plan.kind === 'organization' ? seatsToForm(plan) : null,
    grid,
    otherDay: text(limits.other?.day),
    ceiling: text(limits.script?.ceiling),
    off: Object.fromEntries(UNITS.map(({ key }) => [key, (plan.features_off || []).includes(key)])),
  };
}

// The seats as the server takes them: a number is sent, a blank is left out (and so stays as it is).
function seatsToBody(seats) {
  const included = seatCount(seats.included);
  const most = seatCount(seats.most);
  return {
    ...(typeof included === 'number' ? { seats_included: included } : {}),
    ...(typeof most === 'number' ? { seats_max: most } : {}),
  };
}

// The form as the server takes it. A blank limit is null (no limit); a ceiling makes the script limit soft.
export function formToBody(form) {
  const limits = {};
  for (const { key } of COSTLY_UNITS) {
    const row = form.grid[key];
    limits[key] = { day: whole(row.day), month: whole(row.month), total: whole(row.total) };
  }
  const ceiling = whole(form.ceiling);
  limits.script = { ...limits.script, soft: ceiling !== null, ceiling };
  limits.other = { day: whole(form.otherDay) };
  return {
    name: form.name.trim(),
    price_month_pence: poundsToPence(form.month),
    price_year_pence: poundsToPence(form.year),
    extra_seat_year_pence: poundsToPence(form.seat),
    ...(form.seats ? seatsToBody(form.seats) : {}),
    limits,
    features_off: UNITS.filter(({ key }) => form.off[key]).map(({ key }) => key),
  };
}

// What is wrong with the seat fields: each is 1 to 5,000, the most isn't below the seats included, and a blank is
// allowed only where the plan's own is blank.
function validateSeats({ included, most, mayBeBlank }) {
  const errors = {};
  const first = seatCount(included);
  const last = seatCount(most);
  if (first === undefined || (first === null && !mayBeBlank.included)) errors.seatsIncluded = SEAT_WORDS.problem;
  if (last === undefined || (last === null && !mayBeBlank.most)) errors.seatsMax = SEAT_WORDS.problem;
  else if (typeof first === 'number' && typeof last === 'number' && last < first) errors.seatsMax = SEAT_WORDS.order;
  return errors;
}

// What is wrong with the form, by field: { name, month, "script.day", ceiling, seatsMax, … }. Empty when it can be saved.
export function validatePlan(form) {
  const errors = {};
  if (form.seats) Object.assign(errors, validateSeats(form.seats));
  const name = form.name.trim();
  if (!name) errors.name = 'Give the plan a name.';
  else if (name.length > 80) errors.name = 'Keep the name to 80 characters or fewer.';
  for (const key of ['month', 'year', 'seat']) {
    if (poundsToPence(form[key]) === undefined) errors[key] = 'Write a price such as 7.99.';
  }
  for (const { key } of COSTLY_UNITS) {
    for (const { key: period } of PERIODS) {
      if (whole(form.grid[key][period]) === undefined)
        errors[`${key}.${period}`] = 'Use a whole number, or leave it blank.';
    }
  }
  if (whole(form.otherDay) === undefined) errors.otherDay = 'Use a whole number, or leave it blank.';
  const ceiling = whole(form.ceiling);
  const month = whole(form.grid.script.month);
  if (ceiling === undefined) errors.ceiling = 'Use a whole number, or leave it blank.';
  else if (ceiling !== null && month === null) errors.ceiling = 'Set a monthly limit for scripts first.';
  else if (ceiling !== null && month !== undefined && ceiling < month) {
    errors.ceiling = "The ceiling can't be below the monthly limit.";
  }
  return errors;
}

// Whether the form differs from the plan it came from (Save stays off until it does).
export const planChanged = (form, plan) =>
  JSON.stringify(formToBody(form)) !== JSON.stringify(formToBody(planToForm(plan)));

// The version an edit builds on: the newest, the waiting one if there is one. Teacher Free's edits wait for the monthly
// reset, and the server builds a new version on the newest, so the form starts from it too, or a second edit would send
// the version in force's every field and undo the first.
export const editBase = (plan) => plan.scheduled ?? plan;

// The server's preview of a save (R36): who it reaches now, at renewal and at Teacher Free's monthly reset.
export const readPreview = (raw) => ({
  now: Number(raw?.affected_now ?? 0),
  renewal: Number(raw?.affected_at_renewal ?? 0),
  reset: Number(raw?.affected_at_reset ?? 0),
  resetOn: raw?.reset_on || null,
  from: raw?.effective_from || null,
});

const number = (n) => n.toLocaleString('en-GB');
// The server's "now" and this browser's clock can differ by a little: a version counts as scheduled only past this.
const LATER_MS = 5 * 60 * 1000;
const gets = (n) => (n === 1 ? 'gets' : 'get');

// "New customers get this now. Paying teachers get it at their first renewal after 30 days' notice. 1,830 on Teacher
// Free get it on 1 Dec." Each group that nobody is in is left out. The renewal line has no count: the server's count is
// of every account on the plan, not only the payers (design §3.5, A8).
export function affectedLines(plan, preview, now = new Date()) {
  const free = plan.code === 'teacher_free';
  const who = free ? 'sign-ups' : 'customers';
  const later = preview.from && new Date(preview.from).getTime() - now.getTime() > LATER_MS;
  const lines = [`New ${who} get this ${later ? `from ${ukDay(preview.from, now)}` : 'now'}.`];
  const payers = plan.kind === 'organization' ? 'organizations' : 'teachers';
  if (preview.renewal) lines.push(`Paying ${payers} get it at their first renewal after 30 days' notice.`);
  if (preview.now) lines.push(`${number(preview.now)} on a trial or early access ${gets(preview.now)} it now.`);
  if (preview.reset) {
    const on = preview.resetOn ? ukDay(preview.resetOn, now) : nextMonthStart(now).label;
    lines.push(`${number(preview.reset)} on Teacher Free ${gets(preview.reset)} it on ${on}.`);
  }
  return lines;
}

// The body's fields that differ between two bodies: ["seats_max", "limits", …].
export const changedFields = (was, now) =>
  [...new Set([...Object.keys(was), ...Object.keys(now)])].filter(
    (key) => JSON.stringify(was[key]) !== JSON.stringify(now[key])
  );

export const NO_EFFECT = 'No effect while credits are on.';
const SEAT_FIELDS = ['seats_included', 'seats_max'];

// What each kind of change means for the people on the plan: a seat change reaches nobody who is on it already
// (SOT-6), and while credits are on a plan's unit limits do nothing (SOT-9).
function fieldKind(key) {
  if (SEAT_FIELDS.includes(key)) return 'seats';
  return key === 'limits' ? 'limits' : 'other';
}

// What a save says about its reach, from the fields it changes:
//   reach: whether the "who gets it, and when" lines apply (prices, names and features do; unit limits do while
//          credits are off; seats never);
//   notes: the plain sentences: "No effect while credits are on." when only unit limits change with credits on, and
//          that organizations keep their seats when seats change;
//   limitsIdle: unit limits change while credits are on, with other changes beside them, so each limit's own line ends
//          " · no effect while credits are on".
export function saveMeaning(fields, creditsOn = false) {
  const kinds = new Set(fields.map(fieldKind));
  const limitsIdle = creditsOn && kinds.has('limits');
  const notes = [];
  if (limitsIdle && kinds.size === 1) notes.push(NO_EFFECT);
  if (kinds.has('seats')) notes.push(SEAT_WORDS.kept);
  return {
    reach: kinds.has('other') || (kinds.has('limits') && !creditsOn),
    notes,
    limitsIdle: limitsIdle && kinds.size > 1,
  };
}
