// What the plan pages know without a screen: prices in pounds and pence, a plan as a form and back, what is wrong
// with a form, and the sentence that says who a save reaches (design §3.12, R19, R36). The plan is SOT-3's.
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

// The plans table's cells: the price shown, the period it's sold for, and whether it is on sale.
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

export const onSale = (plan) => (plan.price_month_pence || plan.price_year_pence ? (plan.on_sale ? 'Yes' : 'No') : '—');

// A plan as the form holds it: every field is text, as the owner types it.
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
    grid,
    otherDay: text(limits.other?.day),
    ceiling: text(limits.script?.ceiling),
    off: Object.fromEntries(UNITS.map(({ key }) => [key, (plan.features_off || []).includes(key)])),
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
    limits,
    features_off: UNITS.filter(({ key }) => form.off[key]).map(({ key }) => key),
  };
}

// What is wrong with the form, by field: { name, month, "script.day", ceiling, … }. Empty when it can be saved.
export function validatePlan(form) {
  const errors = {};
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

// "New customers get this now. 214 paying teachers get it at their first renewal after 30 days' notice. 1,830 on
// Teacher Free get it on 1 Dec." Each group that nobody is in is left out.
export function affectedLines(plan, preview, now = new Date()) {
  const free = plan.code === 'teacher_free';
  const who = free ? 'sign-ups' : 'customers';
  const later = preview.from && new Date(preview.from).getTime() - now.getTime() > LATER_MS;
  const lines = [`New ${who} get this ${later ? `from ${ukDay(preview.from, now)}` : 'now'}.`];
  const payers = plan.kind === 'organization' ? 'organization' : 'teacher';
  if (preview.renewal) {
    const noun = preview.renewal === 1 ? payers : `${payers}s`;
    lines.push(
      `${number(preview.renewal)} paying ${noun} ${gets(preview.renewal)} it at their first renewal after 30 days' notice.`
    );
  }
  if (preview.now) lines.push(`${number(preview.now)} on a trial or early access ${gets(preview.now)} it now.`);
  if (preview.reset) {
    const on = preview.resetOn ? ukDay(preview.resetOn, now) : nextMonthStart(now).label;
    lines.push(`${number(preview.reset)} on Teacher Free ${gets(preview.reset)} it on ${on}.`);
  }
  return lines;
}
