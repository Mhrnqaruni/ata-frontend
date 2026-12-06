// Months for the pages that take one (Business, Over fair use): the UK month as "2026-11", read from the address,
// stepped and worded. A month that hasn't started yet is this month, because nothing is recorded for it.
// Area: owner

import { ukMonth } from './ukTime.js';

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;
const wording = new Intl.DateTimeFormat('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });

export const currentMonth = (now = new Date()) => ukMonth(now);

// The month `delta` months from a "2026-11" key: -1 is the one before, across a year's end too.
export function shiftMonth(key, delta) {
  const [year, month] = key.split('-').map(Number);
  const moved = new Date(Date.UTC(year, month - 1 + delta, 1));
  return `${moved.getUTCFullYear()}-${String(moved.getUTCMonth() + 1).padStart(2, '0')}`;
}

export const monthLabel = (key) => wording.format(new Date(`${key}-01T00:00:00Z`));

// The month in the address (?month=2026-09), or this month if it's missing, malformed or still to come.
export function readMonth(params, now = new Date()) {
  const asked = params.get('month') || '';
  const current = currentMonth(now);
  return MONTH.test(asked) && asked <= current ? asked : current;
}

// Whether there is a later month to step to.
export const hasNextMonth = (key, now = new Date()) => key < currentMonth(now);
