// What the plan settings page knows without a screen: the launch state, settings as a form and back (only what changed
// is sent), and the rules the server keeps too (SOT-21.1). The shapes are L5's final ones (v1.2) of `/plan-settings`.
// Area: owner

import { CREDIT_ROWS, UNITS, humanise } from './billingWords.js';
import { whole } from './planRules.js';
import { fromLondonField, toLondonField } from './ukTime.js';

const text = (value) => (value === null || value === undefined ? '' : String(value));
// Credits may be fractions: "10.00" reads as 10, "0.5" stays.
const creditText = (value) => (value === null || value === undefined || value === '' ? '' : String(Number(value)));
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
    ceilings: Object.fromEntries(UNITS.map(({ key }) => [key, text(dayOf(s.trial_ceilings?.[key]))])),
    credits: Object.fromEntries(creditRows(s).map(({ key }) => [key, creditText(s.credits_per_unit[key])])),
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

// A credit amount from a field: "" is none (null), "10" or "0.5" a number, anything else undefined.
export function credit(value) {
  const t = text(value).trim();
  if (t === '') return null;
  return /^\d{1,6}(\.\d{1,2})?$/.test(t) ? Number(t) : undefined;
}

const wholeProblem = (value, { min = 0, max = 999999, blank = true } = {}) => {
  const n = whole(value);
  if (n === null) return blank ? '' : 'Write a number.';
  if (n === undefined || n < min || n > max) return `Use a whole number from ${min} to ${max}.`;
  return '';
};
const creditProblem = (value) => {
  const n = credit(value);
  if (n === null) return 'Write a number.';
  return n === undefined ? 'Use a number such as 10 or 0.5.' : '';
};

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
  for (const key of Object.keys(form.credits)) errors[`credits.${key}`] = creditProblem(form.credits[key]);
  return Object.fromEntries(Object.entries(errors).filter(([, problem]) => problem));
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// The labels of the settings that differ from the stored ones, for the save dialog ("You're changing: …").
export function changedLabels(form, settings) {
  const before = settingsToForm(settings);
  const checks = [
    ['Launch date', form.launchNow || form.launch !== before.launch],
    ['Early-access cut-off', form.cutoff !== before.cutoff],
    ['Early access ends', form.end !== before.end],
    ['Support contact', form.support.trim() !== before.support.trim()],
    ['Teacher trial', form.trialPersonal !== before.trialPersonal],
    ['Organization trial', form.trialOrg !== before.trialOrg],
    ['Trial daily limits', !same(form.ceilings, before.ceilings)],
    ['Credits per action', !same(form.credits, before.credits)],
    ['Pages per script', form.pages !== before.pages],
    ['First class set', form.firstClass !== before.firstClass],
    ['Blocked email domains', !sameDomains(form.domains, before.domains)],
  ];
  return checks.filter(([, changed]) => changed).map(([label]) => label);
}

// The units whose text changed, with what the server takes for each. A unit map changes only the units it names.
const changedUnits = (now, was, read) =>
  Object.fromEntries(
    Object.keys(now)
      .filter((unit) => now[unit] !== was[unit])
      .map((unit) => [unit, read(unit, now[unit])])
  );

// Only the settings that changed, in the server's names, plus the reason. A launch typed as a time is that time on
// London's clock; "Launch now" is the word "now", which the server answers with its own clock; a cleared launch,
// cut-off or contact is null. The early-access end is a UK day; a unit's trial ceiling is its `day` limit, kept beside
// anything else the server holds for that unit.
export function settingsToBody(form, settings, reason) {
  const before = settingsToForm(settings);
  const body = { reason };
  if (form.launchNow) body.plans_launch_at = 'now';
  else if (form.launch !== before.launch) body.plans_launch_at = fromLondonField(form.launch);
  if (form.cutoff !== before.cutoff) body.early_access_cutoff = fromLondonField(form.cutoff);
  if (form.end !== before.end) body.early_access_end = form.end;
  if (form.support.trim() !== before.support.trim()) body.support_contact = supportValue(form.support).value || null;
  if (form.trialPersonal !== before.trialPersonal) body.trial_days_personal = whole(form.trialPersonal);
  if (form.trialOrg !== before.trialOrg) body.trial_days_org = whole(form.trialOrg);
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
