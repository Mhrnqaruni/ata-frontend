// What the plan settings page knows without a screen: the launch state, settings as a form and back (only what changed
// is sent), and the rules the server keeps too (SOT-21.1; Phase 1.62 SOT-2: credit amounts, whole-number costs).
// Area: owner

import { ownerError } from '../ownerErrors.js';
import { CREDIT_ROWS, UNITS, humanise } from './billingWords.js';
import { AMOUNT_KEYS } from './changeLabels.js';
import { whole } from './planRules.js';
import { fromLondonField, toLondonField } from './ukTime.js';

const text = (value) => (value === null || value === undefined ? '' : String(value));
const blankValue = (value) => value === null || value === undefined || value === '';
// A number as a field shows it, with its commas: 8000 is "8,000", "10.00" is "10" (QA Q25).
const commaText = (value) => (blankValue(value) ? '' : Number(value).toLocaleString('en-GB'));

// The server's limits (settings_rules.py): amounts 0–1,000,000, costs 0–1,000, trial seats 1–5,000.
export const MAX_AMOUNT = 1000000;
export const MAX_COST = 1000;
export const MAX_SEATS = 5000;

// The Credits card's own words (design §3.1, §4, §5).
export const CREDIT_WORDS = {
  off: "Credits are off: each plan's per-action limits apply. Switching them on is a technical step.",
  note: "Changes apply at once. Before you save, you'll see who a lower amount affects.",
  costsOff: 'Used only while credits are on',
  fold: 'Used only while credits are off: trial daily limits, first class set (scripts)',
  blank: 'Enter a whole number of credits.',
  amountRange: 'Use a whole number from 0 to 1,000,000.',
  costRange: 'Use a whole number from 0 to 1,000.',
  seatsRange: 'Use a whole number from 1 to 5,000.',
};

// A whole number from a field, commas and spaces dropped first ("9,000" is 9000): "" is null, anything else undefined.
export function wholeOf(value) {
  const t = text(value).replace(/[\s,]/g, '');
  if (t === '') return null;
  return /^\d{1,9}$/.test(t) ? Number(t) : undefined;
}

const rangeProblem = (value, min, max, words) => {
  const n = wholeOf(value);
  return n === null || n === undefined || n < min || n > max ? words : '';
};

// Credits are on while any plan has an amount (`derive.py`): the first class set alone doesn't switch them on.
export function creditsOn(settings) {
  const map = settings?.credit_amounts || {};
  return Object.keys(map).some((key) => key !== 'first_class_set' && !blankValue(map[key]));
}

// The first class set in force (D16): its own amount, or, while that key is missing, the first class set's scripts at
// the script's cost, as the server works it out (`usage_plan.py:201–202`).
export function firstClassSetInForce(settings) {
  const stored = settings?.credit_amounts?.first_class_set;
  if (!blankValue(stored)) return Number(stored);
  const scripts = Number(settings?.first_class_set_scripts ?? 0);
  const cost = Number(settings?.credits_per_unit?.script ?? 0);
  return Math.round(scripts * cost);
}

// Every amount in force, by key: a number, or null for a plan that has none.
export function amountsInForce(settings) {
  const map = settings?.credit_amounts || {};
  return Object.fromEntries(
    AMOUNT_KEYS.map((key) => {
      if (key === 'first_class_set') return [key, firstClassSetInForce(settings)];
      return [key, blankValue(map[key]) ? null : Number(map[key])];
    })
  );
}

// Whether any amount field differs from the value in force (SOT-12 #12), so an untouched form sends no amounts.
export const amountsChanged = (form, settings) => {
  const inForce = amountsInForce(settings);
  return AMOUNT_KEYS.some((key) => wholeOf(form.amounts?.[key]) !== inForce[key]);
};

// "On since 8 Dec 2026", from `credits_since`, in UK time; nothing while credits are off or the day is unknown.
const sinceFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  timeZone: 'Europe/London',
});
export function sinceWords(settings) {
  const since = settings?.credits_since;
  if (!creditsOn(settings) || !since || Number.isNaN(new Date(since).getTime())) return '';
  return `On since ${sinceFormat.format(new Date(since))}`;
}
// A typed launch time may be this far behind the clock: the owner takes a moment between typing and saving, and
// the server allows the same two minutes.
const GRACE_MS = 120000;

// Plans are dormant until `plans_launch_at` arrives (SOT-20.1, SOT-21.1): off (no date), scheduled (a later date),
// or live (the date has passed, and the date is then fixed).
export function launchState(settings, now = new Date()) {
  const at = settings?.plans_launch_at || null;
  if (!at) return { state: 'off', launched: false, locked: false, at: null };
  const launched = new Date(at).getTime() <= now.getTime();
  return { state: launched ? 'live' : 'scheduled', launched, locked: launched || Boolean(settings.launch_locked), at };
}

// A unit's trial ceiling is shaped like a plan's limits ({ day: 60 }); an older answer was the bare number.
const dayOf = (value) => (value && typeof value === 'object' ? value.day : value);

// The units whose credits the server holds, in the panel's order, then any it holds that the panel doesn't know:
// only those can be saved, since the server refuses a unit it doesn't know.
export function creditRows(settings) {
  const held = settings?.credits_per_unit || {};
  const known = CREDIT_ROWS.filter(({ key }) => key in held);
  const others = Object.keys(held)
    .filter((key) => !CREDIT_ROWS.some((row) => row.key === key))
    .map((key) => ({ key, label: humanise(key) }));
  return [...known, ...others];
}

export function settingsToForm(settings) {
  const s = settings || {};
  return {
    launch: toLondonField(s.plans_launch_at),
    launchNow: false,
    cutoff: toLondonField(s.early_access_cutoff),
    // the UK day the server gives; an older answer was an instant, read on London's clock
    end: s.early_access_end_on || toLondonField(s.early_access_end).slice(0, 10),
    support: text(s.support_contact),
    trialPersonal: text(s.trial_days_personal),
    trialOrg: text(s.trial_days_org),
    trialSeats: text(s.org_trial_seats),
    trialAuto: s.trial_auto !== false, // Automatic trials (Phase 1.67): on unless the server says it's off
    ceilings: Object.fromEntries(UNITS.map(({ key }) => [key, text(dayOf(s.trial_ceilings?.[key]))])),
    // each amount at the value in force, never blank for the first class set (D16)
    amounts: Object.fromEntries(Object.entries(amountsInForce(s)).map(([key, value]) => [key, commaText(value)])),
    credits: Object.fromEntries(creditRows(s).map(({ key }) => [key, commaText(s.credits_per_unit[key])])),
    pages: text(s.pages_per_script),
    firstClass: text(s.first_class_set_scripts),
    domains: (Array.isArray(s.blocked_domains) ? s.blocked_domains : []).join('\n'),
  };
}

// The settings shown but not edited here: the two terms versions. Changing one asks every account to accept again,
// which is a legal step, not a setting to move from this page.
export function otherSettings(settings) {
  const s = settings || {};
  return { termsVersion: s.terms_version || '', orgTermsVersion: s.org_terms_version || '' };
}

const DOMAIN = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/;

// The blocked email domains as typed: one a line, or separated by commas or spaces. Each is trimmed and lower-cased,
// loses a leading "@", and is listed once. `bad` holds what isn't a domain, as it was typed.
export function parseDomains(value) {
  const list = [];
  const bad = [];
  for (const piece of text(value).split(/[\s,;]+/)) {
    const domain = piece.trim().toLowerCase().replace(/^@/, '');
    if (!domain) continue;
    if (!DOMAIN.test(domain)) bad.push(piece.trim());
    else if (!list.includes(domain)) list.push(domain);
  }
  return { list, bad };
}

// Whether two typed lists hold the same domains: order, case and spacing don't count.
const sameDomains = (a, b) =>
  JSON.stringify([...parseDomains(a).list].sort()) === JSON.stringify([...parseDomains(b).list].sort());

// The support contact as it is stored: an email becomes mailto:, https and mailto stay, and blank clears it.
export function supportValue(value) {
  const t = text(value).trim();
  if (t === '') return { value: '', problem: '' };
  if (/^[^@\s:/]+@[^@\s:/]+\.[^@\s:/]+$/.test(t)) return { value: `mailto:${t}`, problem: '' };
  if (/^(mailto:[^@\s]+@[^@\s]+|https:\/\/\S+)$/i.test(t)) return { value: t, problem: '' };
  return { value: t, problem: 'Use an email address, or an address starting with https://.' };
}

// What one action costs, from a field: a whole number of credits from 0 to 1,000, as the server takes it (QA Q3), with
// commas and spaces dropped. "" is none (null), anything else undefined.
export function credit(value) {
  const n = wholeOf(value);
  if (n === null) return null;
  return n !== undefined && n <= MAX_COST ? n : undefined;
}

const wholeProblem = (value, { min = 0, max = 999999, blank = true } = {}) => {
  const n = whole(value);
  if (n === null) return blank ? '' : 'Write a number.';
  if (n === undefined || n < min || n > max) return `Use a whole number from ${min} to ${max}.`;
  return '';
};

// An amount's problem, in the words beside its field (SOT-2 point 2): a blank is refused, so the form never switches
// credits off (D13), and 0 is allowed.
export function amountProblem(value) {
  if (wholeOf(value) === null) return CREDIT_WORDS.blank;
  return rangeProblem(value, 0, MAX_AMOUNT, CREDIT_WORDS.amountRange);
}

// The Credits card's and trial seats' problems: the amounts only while credits are on (D17), the costs always, and
// the trial seats once the server gives them or the owner typed one.
function creditErrors(form, settings) {
  const errors = {};
  if (creditsOn(settings)) {
    for (const key of AMOUNT_KEYS) errors[`amount.${key}`] = amountProblem(form.amounts?.[key]);
  }
  for (const key of Object.keys(form.credits)) {
    errors[`credits.${key}`] = rangeProblem(form.credits[key], 0, MAX_COST, CREDIT_WORDS.costRange);
  }
  if (settings?.org_trial_seats !== undefined || text(form.trialSeats) !== '') {
    errors.trialSeats = rangeProblem(form.trialSeats, 1, MAX_SEATS, CREDIT_WORDS.seatsRange);
  }
  return errors;
}

// The launch field: what is wrong with it, and the launch instant (ms, or null) the form would leave.
function launchCheck(form, settings, now) {
  const stored = settings?.plans_launch_at ? new Date(settings.plans_launch_at).getTime() : null;
  if (form.launch === settingsToForm(settings).launch && !form.launchNow) return { problem: '', at: stored };
  if (launchState(settings, now).locked) return { problem: "The launch date can't change after launch.", at: stored };
  if (form.launchNow) return { problem: '', at: now.getTime() };
  if (form.launch === '') return { problem: '', at: null };
  const instant = fromLondonField(form.launch);
  if (!instant) return { problem: 'Write a date and a time.', at: stored };
  const at = new Date(instant).getTime();
  return at < now.getTime() - GRACE_MS ? { problem: 'Pick now, or a later time.', at: stored } : { problem: '', at };
}

// The cut-off may be blank (it follows the launch). It is never before the launch, even when the launch moved, and
// once plans have launched it only moves later than the one in force.
function cutoffProblem(form, launchAt, settings, now) {
  if (form.cutoff === '') return '';
  const cutoff = fromLondonField(form.cutoff);
  if (!cutoff) return 'Write a date and a time.';
  if (launchAt === null) return 'Set the launch date first.';
  const at = new Date(cutoff).getTime();
  if (at < launchAt) return "The cut-off can't be before the launch.";
  const inForce = settings?.early_access_cutoff_effective
    ? new Date(settings.early_access_cutoff_effective).getTime()
    : null;
  if (launchState(settings, now).launched && inForce !== null && at < inForce) {
    return 'Once plans have launched, the cut-off can only move later.';
  }
  return '';
}

// What is wrong with the form, by field: { launch, cutoff, end, support, trialPersonal, … }. Empty when it can be saved.
export function validateSettings(form, settings, now = new Date()) {
  const before = settingsToForm(settings);
  const launch = launchCheck(form, settings, now);
  const errors = { launch: launch.problem, cutoff: cutoffProblem(form, launch.at, settings, now) };
  if (!/^\d{4}-\d\d-\d\d$/.test(form.end)) errors.end = 'Pick a date.';
  else if (form.end < before.end) errors.end = 'It can only move later.';
  errors.support = supportValue(form.support).problem;
  errors.trialPersonal = wholeProblem(form.trialPersonal, { max: 365, blank: false });
  errors.trialOrg = wholeProblem(form.trialOrg, { max: 365, blank: false });
  errors.pages = wholeProblem(form.pages, { min: 1, max: 50, blank: false });
  // a server that doesn't give the first class set leaves it blank, and untouched it is no problem
  if (form.firstClass !== before.firstClass)
    errors.firstClass = wholeProblem(form.firstClass, { max: 100000, blank: false });
  const { bad } = parseDomains(form.domains);
  if (bad.length) {
    errors.domains = `Not a domain: ${bad.slice(0, 3).join(', ')}${bad.length > 3 ? ' …' : ''}. Write domains such as mailinator.com.`;
  }
  for (const { key } of UNITS) errors[`ceiling.${key}`] = wholeProblem(form.ceilings[key]);
  Object.assign(errors, creditErrors(form, settings));
  return Object.fromEntries(Object.entries(errors).filter(([, problem]) => problem));
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Beside Save when the preview fails: the server's refusal (a refused value, 422, names no field, QA Q26; a launch
// that has arrived is 409), or else that the check didn't run. Save stays on, to try again.
export const CHECK_FAILED = "Couldn't check this change. Try again.";
export const checkProblem = (failure) =>
  [409, 422].includes(failure?.response?.status) ? ownerError(failure, CHECK_FAILED) : CHECK_FAILED;

// The units whose text changed, with what the server takes for each. A unit map changes only the units it names.
const changedUnits = (now, was, read) =>
  Object.fromEntries(
    Object.keys(now)
      .filter((unit) => now[unit] !== was[unit])
      .map((unit) => [unit, read(unit, now[unit])])
  );

// Only the settings that changed, in the server's names: the preview's body (SOT-10), and the save's without its
// reason. A launch typed as a time is that time on London's clock; "Launch now" is the word "now", which the server
// answers with its own clock; a cleared launch, cut-off or contact is null. The early-access end is a UK day; a unit's
// trial ceiling is its `day` limit, kept beside anything else the server holds for that unit.
export function settingsAsked(form, settings) {
  const before = settingsToForm(settings);
  const body = {};
  if (form.launchNow) body.plans_launch_at = 'now';
  else if (form.launch !== before.launch) body.plans_launch_at = fromLondonField(form.launch);
  if (form.cutoff !== before.cutoff) body.early_access_cutoff = fromLondonField(form.cutoff);
  if (form.end !== before.end) body.early_access_end = form.end;
  if (form.trialAuto !== before.trialAuto) body.trial_auto = form.trialAuto;
  if (form.support.trim() !== before.support.trim()) body.support_contact = supportValue(form.support).value || null;
  if (form.trialPersonal !== before.trialPersonal) body.trial_days_personal = whole(form.trialPersonal);
  if (form.trialOrg !== before.trialOrg) body.trial_days_org = whole(form.trialOrg);
  if (wholeOf(form.trialSeats) !== wholeOf(before.trialSeats)) body.org_trial_seats = wholeOf(form.trialSeats);
  // The amounts map is saved whole, so a change sends every key (SOT-12 #1); nothing while credits are off (D17)
  if (creditsOn(settings) && amountsChanged(form, settings)) {
    body.credit_amounts = Object.fromEntries(AMOUNT_KEYS.map((key) => [key, wholeOf(form.amounts[key])]));
  }
  if (!same(form.ceilings, before.ceilings)) {
    body.trial_ceilings = changedUnits(form.ceilings, before.ceilings, (unit, value) => {
      const held = settings?.trial_ceilings?.[unit];
      return { ...(held && typeof held === 'object' ? held : {}), day: whole(value) };
    });
  }
  if (!same(form.credits, before.credits)) {
    body.credits_per_unit = changedUnits(form.credits, before.credits, (unit, value) => credit(value));
  }
  if (form.pages !== before.pages) body.pages_per_script = whole(form.pages);
  if (form.firstClass !== before.firstClass) body.first_class_set_scripts = whole(form.firstClass);
  if (!sameDomains(form.domains, before.domains)) body.blocked_domains = parseDomains(form.domains).list;
  return body;
}

// The save's body: what changed, with the reason (SOT-9).
export const settingsToBody = (form, settings, reason) => ({ reason, ...settingsAsked(form, settings) });

// Whether anything would be sent: Save stays off until it would.
export const settingsChanged = (form, settings) => Object.keys(settingsAsked(form, settings)).length > 0;

// Automatic trials (Phase 1.67, design §3.11, SOT-8): the switch's state as the form has it. "Off since 14 Dec 2026"
// while the saved switch is off and the server knows since when. A switch flipped but not yet saved says "On when you
// save" or "Off when you save", since it waits for the page's Save (T5).
export function trialAutoState(form, settings) {
  const saved = settings?.trial_auto !== false;
  if (form.trialAuto !== saved) return form.trialAuto ? 'On when you save' : 'Off when you save';
  if (form.trialAuto) return 'On';
  const since = settings?.trial_auto === false ? settings.trial_auto_off_since : null;
  return since && !Number.isNaN(new Date(since).getTime()) ? `Off since ${sinceFormat.format(new Date(since))}` : 'Off';
}

// A trial length as the form shows it while the field is a valid number, else the saved one: the hint shows no typo.
const trialDays = (typed, saved) =>
  wholeProblem(typed, { max: 365, blank: false }) ? Number(saved) || 0 : whole(typed);
const aTrial = (days) => (days ? `a ${days}-day` : 'no');

// The switch's hint (design §3.11), with the two trial lengths: what each position does, whichever is set (U10).
export function trialAutoHint(form, settings) {
  const teacher = aTrial(trialDays(form.trialPersonal, settings?.trial_days_personal));
  const org = aTrial(trialDays(form.trialOrg, settings?.trial_days_org));
  return (
    `On: new teachers get ${teacher} Teacher Pro trial, and new organisations ${org} trial. Off: new teachers ` +
    'start on Teacher Free, and a new organisation is paused until its admin uses a voucher. Either way, trials ' +
    'already running carry on.'
  );
}
