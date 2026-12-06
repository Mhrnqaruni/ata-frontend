// How a recorded owner change reads in a table: "Before → After" as a few short lines, from the two objects the server
// keeps (SOT-9's `before` and `after`). A value reads as its own kind: a time in UK time, a flag as yes or no.
// Area: owner

import { humanise } from './billingWords.js';
import { ukDay, ukTime } from './ukTime.js';

const DATE_TIME = /^\d{4}-\d\d-\d\dT\d\d:\d\d/;
const DATE_ONLY = /^\d{4}-\d\d-\d\d$/;
const LONGEST = 48;

// One stored value in words: nothing is "—", times and days are UK, a list is its items.
export function valueWords(value) {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  if (typeof value === 'number') return value.toLocaleString('en-GB');
  if (Array.isArray(value)) return value.length ? value.map(valueWords).join(', ') : 'none';
  if (typeof value === 'object') return JSON.stringify(value);
  const text = String(value);
  if (DATE_TIME.test(text)) return ukTime(text);
  if (DATE_ONLY.test(text)) return ukDay(text);
  return text.length > LONGEST ? `${text.slice(0, LONGEST - 1)}…` : text;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// An object's leaves by path: { limits: { script: { month: 300 } } } is { "limits.script.month": 300 }. A list is a leaf.
function leaves(value, path = []) {
  if (value && typeof value === 'object' && !Array.isArray(value)) {
    return Object.entries(value).flatMap(([key, inner]) => leaves(inner, [...path, key]));
  }
  return path.length ? [[path.join('.'), value]] : [];
}

const nameOf = (path) => path.split('.').map(humanise).join(' · ');

// What differs between before and after, as { key, from, to } lines: the first `max`, and how many more there are.
// A nested value is read leaf by leaf: "Limits · Script · Month 300 → 350".
export function changeLines(before, after, max = 3) {
  const was = Object.fromEntries(leaves(before));
  const now = Object.fromEntries(leaves(after));
  const lines = [...new Set([...Object.keys(was), ...Object.keys(now)])]
    .filter((path) => !same(was[path], now[path]))
    .map((path) => ({ key: nameOf(path), from: valueWords(was[path]), to: valueWords(now[path]) }));
  return { shown: lines.slice(0, max), more: Math.max(0, lines.length - max) };
}

// The same lines as sentences, for a save confirmation: "Limits · Script · Month: 300 → 250", then "and 2 more" (#342b).
export function changeSentences(before, after, max = 3) {
  const { shown, more } = changeLines(before, after, max);
  const lines = shown.map(({ key, from, to }) => `${key}: ${from} → ${to}`);
  return more ? [...lines, `and ${more} more`] : lines;
}
