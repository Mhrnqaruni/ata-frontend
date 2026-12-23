// How a change reads in words (SOT-4, R3), keyed by the server's field names in `changeLabels.js`: a value by its kind
// ("£8.99", "8,000 credits a month"), a change as "Price a month: £7.99 → £8.99", and the record's few lines.
// Area: owner

import { planLabel, statusLabel, unitLabel } from './billingWords.js';
import { AMOUNT_KEYS, AMOUNT_LABELS, BLANK_WORDS, KIND_UNITS, labelOf, limitLabel } from './changeLabels.js';
import { money } from './planRules.js';
import { ukDay, ukTime } from './ukTime.js';

const DATE_TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d/;
const DATE_ONLY = /^\d{4}-\d\d-\d\d$/;
const LONGEST = 48;

const blank = (value) => value === null || value === undefined || value === '';
const cut = (text) => (text.length > LONGEST ? `${text.slice(0, LONGEST - 1)}…` : text);
const asNumber = (value) => {
  if (typeof value === 'number') return value;
  return typeof value === 'string' && /^-?\d+(\.\d+)?$/.test(value.trim()) ? Number(value) : null;
};

// A number as the panel prints it: "8,000", "0.5".
export const numberWords = (n) => Number(n).toLocaleString('en-GB');

// A count and its word, singular for one: "1 credit", "8,000 credits", "1 teacher".
export const countWords = (n, word, plural = `${word}s`) => `${numberWords(n)} ${Number(n) === 1 ? word : plural}`;

// Today's words for a value of no known kind: a time in UK time, a list as its items, long text cut short.
function rawWords(value) {
  if (blank(value)) return '—';
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  if (typeof value === 'number') return numberWords(value);
  if (Array.isArray(value)) return value.length ? value.map(rawWords).join(', ') : 'none';
  if (typeof value === 'object') return JSON.stringify(value);
  const text = String(value);
  if (DATE_TIME.test(text)) return ukTime(text);
  if (DATE_ONLY.test(text)) return ukDay(text);
  return cut(text);
}

const READERS = {
  money: (value) => money(Number(value)),
  time: (value) => ukTime(value),
  day: (value) => ukDay(value),
  ends: (value) => ukDay(value),
  status: (value) => statusLabel(value).toLowerCase(),
  plan: (value) => planLabel(value),
  paid_by: (value) => String(value),
  flag: (value) => (value ? 'On' : 'Off'),
  list: (value) => (Array.isArray(value) ? value.join(', ') : String(value)),
  features: (value) => (Array.isArray(value) ? value.map(unitLabel).join(', ') : String(value)),
  text: (value) => cut(String(value)),
  raw: rawWords,
};

// One value's words by kind, without its unit: "8,000", "£8.99", "31 Aug 2027", "trial", "No limit".
function bareWords(kind, value) {
  if (blank(value) || (Array.isArray(value) && !value.length)) return BLANK_WORDS[kind] || 'not set';
  if (READERS[kind]) return READERS[kind](value);
  const n = asNumber(value);
  return n === null ? rawWords(value) : numberWords(n);
}

// One value's words with its unit, singular for one: "8,000 credits a month", "1 seat", "30 days".
function unitWords(kind, value) {
  const unit = KIND_UNITS[kind];
  const n = asNumber(value);
  if (!unit || blank(value) || n === null) return bareWords(kind, value);
  return `${countWords(n, unit.one)}${unit.tail || ''}`;
}

// A stored value's words, read by its key in the words table: valueWords('price_month_pence', 899) is "£8.99",
// valueWords('credit_amounts.school', 8000) is "8,000 credits a month for each teacher". A value given with no key
// reads in today's words, as an unknown key does: valueWords(1830) is "1,830".
export function valueWords(...args) {
  if (args.length < 2) return rawWords(args[0]);
  const [key, value] = args;
  return unitWords(labelOf(key).kind, value);
}

// What a list change added and removed: "added mailinator.com; removed tempmail.test".
function listDiff(kind, was, now) {
  const read = kind === 'features' ? unitLabel : String;
  const a = Array.isArray(was) ? was : [];
  const b = Array.isArray(now) ? now : [];
  const added = b.filter((item) => !a.includes(item)).map(read);
  const removed = a.filter((item) => !b.includes(item)).map(read);
  return [added.length ? `added ${added.join(', ')}` : '', removed.length ? `removed ${removed.join(', ')}` : '']
    .filter(Boolean)
    .join('; ');
}

// The "before" side's words: bare when both sides are numbers of one unit, so the unit follows the last number once
// ("8,000 → 5,000 credits a month"); with the unit for days ("30 days → 21 days") and for a blank on either side.
function fromWords(kind, was, now) {
  const unit = KIND_UNITS[kind];
  const numbers = asNumber(was) !== null && asNumber(now) !== null;
  return unit && !unit.both && numbers ? bareWords(kind, was) : unitWords(kind, was);
}

// One changed value as a line: { path, key, from, to, text }. A list says what it added and removed, and a change with
// no before (a reset link) reads as its after alone.
function leafLine(path, was, now, oneSided) {
  const { label, kind } = labelOf(path);
  const from = oneSided ? '—' : fromWords(kind, was, now);
  const to = unitWords(kind, now);
  const diff = kind === 'list' || kind === 'features' ? listDiff(kind, was, now) : '';
  const text = diff || oneSided ? `${label}: ${diff || to}` : `${label}: ${from} → ${to}`;
  return { path, key: label, from, to, text, before: was, after: now };
}

const untilWords = (ends) => (ends ? `, until ${ukDay(ends)}` : ', no end');
const forWords = (user) => (user ? ' · for one member' : ' · for every member');

// A Change limits row: "Credits a month: 8,000 → 10,000, until 31 Dec · for one member". A row saved before this phase
// has no `before`, so it reads from "the plan's amount" (credits) or "the plan's limit" (a unit).
function limitLine(before, after) {
  const key = limitLabel(after.unit, after.period);
  const kind = after.period === 'ceiling' ? 'ceiling' : 'limit';
  let from = after.unit === 'credits' ? "the plan's amount" : "the plan's limit";
  if (before && typeof before === 'object') from = bareWords(kind, before.value);
  const to = `${bareWords(kind, after.value)}${untilWords(after.ends_on)}${forWords(after.user_id)}`;
  return { path: 'limit', key, from, to, text: `${key}: ${from} → ${to}` };
}

// A Grant extra row: "Extra credits: +2,000, until 31 Dec · for one member".
function grantLine(after) {
  const key = after.unit === 'credits' ? 'Extra credits' : `Extra ${unitLabel(after.unit).toLowerCase()}`;
  const to = `+${numberWords(after.quantity)}${untilWords(after.ends_on)}${forWords(after.user_id)}`;
  return { path: 'grant', key, from: '—', to, text: `${key}: ${to}` };
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const has = (value, ...keys) => Boolean(value) && typeof value === 'object' && keys.every((key) => key in value);

// An object's leaves by path: { limits: { script: { month: 300 } } } is { "limits.script.month": 300 }. A list is a leaf.
function leaves(value, path = []) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return Object.entries(value).flatMap(([key, inner]) => leaves(inner, [...path, key]));
  }
  return path.length ? [[path.join('.'), value]] : [];
}

// Every line a change makes, from the two objects the server keeps (or a preview's before and after), in order.
export function changeItems(before, after) {
  if (has(after, 'unit', 'period', 'value')) return [limitLine(before, after)];
  if (has(after, 'unit', 'quantity')) return [grantLine(after)];
  const was = Object.fromEntries(leaves(before));
  const now = Object.fromEntries(leaves(after));
  const oneSided = before === null || before === undefined;
  return [...new Set([...Object.keys(was), ...Object.keys(now)])]
    .filter((path) => !same(was[path], now[path]) && !labelOf(path).hidden)
    .map((path) => leafLine(path, was[path], now[path], oneSided));
}

// "Claude Sonnet 5.6 → Claude Opus 5.6" that can only break after the arrow, never inside a name.
export const wholeNames = (value) => value.replaceAll(' ', '\u00a0').replaceAll('→\u00a0', '→ ');

// The record's "Before → After": the first `max` lines as { key, from, to }, and how many more there are.
export function changeLines(before, after, max = 3) {
  const lines = changeItems(before, after);
  const shown = lines.slice(0, max).map(({ key, from, to }) => ({ key, from, to }));
  return { shown, more: Math.max(0, lines.length - max) };
}

// The same lines as sentences, for a confirmation: "Price a month: £7.99 → £8.99". Every line by default; with
// `{ max }`, the first `max` and then "and 2 more".
export function changeSentences(before, after, options = {}) {
  const max = typeof options === 'number' ? options : (options?.max ?? Infinity);
  const lines = changeItems(before, after).map((line) => line.text);
  const more = Math.max(0, lines.length - max);
  return more ? [...lines.slice(0, max), `and ${more} more`] : lines;
}

// Plan settings' confirmation (SOT-3, design §3.2): under a change, what it does. A note is { warn, text }: the warn
// part shows in the warn colour, then the plain rest. D15's rule, in D22's words:
export const STARTED_WORDS =
  'Work that has already started finishes, except a Quick assessment, which may pause at its last check with nothing lost.';
export const UNCOUNTED_WORDS = "Couldn't count who this affects.";
const RUNNING_TRIALS = "It applies at once to running trials you haven't extended or restarted.";
const DAY_MS = 86400000;

// Who a lower amount affects, from the preview's `affected` item: a count, "Nobody has…", or, at 0, everyone on it.
export function countNote({ key, now: amount, period, teachers }) {
  const extra = key === 'teacher_free' ? 'extra credits or some of their first class set left' : 'extra credits';
  const name = AMOUNT_LABELS[key]?.label || labelOf(`credit_amounts.${key}`).label;
  if (Number(amount) === 0) {
    return { warn: `While it's 0, no teacher on ${name} can start new AI work, unless they have ${extra}.`, text: '' };
  }
  if (teachers === null || teachers === undefined) return { warn: '', text: UNCOUNTED_WORDS };
  const credits = numberWords(amount);
  const used = countWords(amount, 'credit'); // "1 credit", "5,000 credits" (QA-162-2)
  const trial = period === 'trial';
  if (!teachers) {
    const nobody = trial ? `Nobody on a trial has used ${used} yet.` : `Nobody has used ${used} this month yet.`;
    return { warn: '', text: nobody };
  }
  const who = `${countWords(teachers, 'teacher')} ${Number(teachers) === 1 ? 'has' : 'have'} already used`;
  if (trial) {
    return {
      warn: `${who} ${credits} or more of their trial's credits.`,
      text: ` Unless they have ${extra}, they can't start new AI work before their trial ends.`,
    };
  }
  return {
    warn: `${who} ${used} or more this month.`,
    text: ` Unless they have ${extra}, they can't start new AI work until next month. ${STARTED_WORDS}`,
  };
}

// A lower amount, or a blank becoming a number, which switches that plan from units to credits (SOT-3).
const lowered = (item) => {
  const [was, now] = [asNumber(item.before), asNumber(item.after)];
  return now !== null && (was === null || now < was);
};

// A credit amount's note: the count under a lower amount (0 needs no count), the first class set's own line, and
// nothing for a higher one. `affected` is null when the count failed (QA Q23).
function amountNote(item, affected) {
  const key = item.path.split('.')[1];
  if (!lowered(item)) return null;
  if (key === 'first_class_set')
    return { warn: '', text: "It applies at once to Free teachers who haven't used theirs up." };
  const found = Array.isArray(affected) ? affected.find((row) => row.key === key) : null;
  if (found || asNumber(item.after) === 0) return countNote(found || { key, now: 0 });
  return Array.isArray(affected) ? null : { warn: '', text: UNCOUNTED_WORDS };
}

// A trial length reaches running trials (design §3.2.3, D21): a teacher's trial runs from sign-up, an organization made
// before launch has its trial from launch, so the browser works out that day from the launch and the new number.
function trialNote(item, launchAt, now) {
  const was = asNumber(item.before);
  const days = asNumber(item.after);
  if (was === null || days === null) return null;
  if (item.path === 'trial_days_personal') {
    if (days < was) return { warn: `Trials already past day ${days} end now.`, text: ` ${RUNNING_TRIALS}` };
    const extra = countWords(days - was, 'day');
    return {
      warn: '',
      text: `Trials that ended in the last ${extra} start again, until day ${days}. ${RUNNING_TRIALS}`,
    };
  }
  if (!launchAt || Number.isNaN(new Date(launchAt).getTime())) return null;
  const end = new Date(new Date(launchAt).getTime() + days * DAY_MS);
  if (end.getTime() <= now.getTime())
    return { warn: 'Organizations made before launch: their trial ends now.', text: '' };
  return {
    warn: '',
    text: `Organizations made before launch: their trial now ends on ${ukDay(end.toISOString(), now)}.`,
  };
}

// Automatic trials (Phase 1.67, SOT-8): nothing is retroactive, so the line says who the change reaches.
const trialAutoNote = (item) => ({
  warn: '',
  text: `Teachers who sign up from now on ${item.after ? 'will' : "won't"} get a trial.`,
});

// A preview's change as the record keeps it ({ setting: value } on each side); a bare value is wrapped the same way.
const sideOf = (change, side) => {
  const value = change[side];
  return value && typeof value === 'object' && !Array.isArray(value) && change.setting in value
    ? value
    : { [change.setting]: value };
};

// The amounts in the form's order, since the stored map keeps no order of its own; a key the form lacks goes last.
const formOrder = (item) => {
  const index = AMOUNT_KEYS.indexOf(item.path.split('.')[1]);
  return index < 0 ? AMOUNT_KEYS.length : index;
};

// The confirmation from the preview: one block per line, in SOT-4's words, each with the notes under it. D15's
// sentence follows the last cost line once.
export function settingsConfirmation(preview, launchAt, now = new Date()) {
  const blocks = [];
  for (const change of preview?.changes || []) {
    const items = changeItems(sideOf(change, 'before'), sideOf(change, 'after'));
    if (change.setting === 'credit_amounts') items.sort((a, b) => formOrder(a) - formOrder(b));
    for (const item of items) {
      let note = null;
      if (item.path.startsWith('credit_amounts.')) note = amountNote(item, preview.affected);
      else if (item.path.startsWith('trial_days_')) note = trialNote(item, launchAt, now);
      else if (item.path === 'trial_auto') note = trialAutoNote(item);
      blocks.push({ line: item.text, notes: note ? [note] : [] });
    }
    if (change.setting === 'credits_per_unit' && items.length) {
      blocks[blocks.length - 1].notes.push({ warn: '', text: STARTED_WORDS });
    }
  }
  return blocks;
}
