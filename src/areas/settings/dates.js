// Dates as the plan pages show them, in UK time (Phase 1.53, SOT-11): "17 Dec", or "31 Aug 2027" when the year isn't this one,
// the UK day a plan's end instant closes (the instant less 1 ms), and whole days between days. Month names are written out here.
// Area: settings

const TIME_ZONE = 'Europe/London';
const DAY = 24 * 60 * 60 * 1000;
const SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

// The UK calendar day of an instant as { year, month (1 to 12), day }, or null when it can't be read.
function ukParts(iso) {
  const date = new Date(iso ?? NaN);
  if (Number.isNaN(date.getTime())) return null;
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(date);
  const pick = (type) => Number(parts.find((part) => part.type === type).value);
  return { year: pick('year'), month: pick('month'), day: pick('day') };
}

const withYear = (day) => (day ? `${day.day} ${SHORT[day.month - 1]} ${day.year}` : '');

// A day as "17 Dec", with the year when it isn't `now`'s; '' for no day.
function show(day, now) {
  if (!day) return '';
  return day.year === ukParts(new Date(now).toISOString())?.year ? `${day.day} ${SHORT[day.month - 1]}` : withYear(day);
}

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

// The UK day an end closes: the instant less 1 ms, so a plan that ends at 00:00 on 25 Dec ends on 24 Dec, whether the clocks
// stand at GMT or BST. A bare date ("2027-08-31", as early_access_until comes) is that day itself.
function endParts(iso) {
  if (typeof iso === 'string' && DATE_ONLY.test(iso)) return ukParts(`${iso}T12:00:00Z`);
  const ms = Date.parse(iso ?? '');
  return Number.isFinite(ms) ? ukParts(ms - 1) : null;
}

/** "17 Dec", with the year ("31 Aug 2027") when it isn't `now`'s year; '' for no date. */
export const ukDate = (iso, now = Date.now()) => show(ukParts(iso), now);

/** The same for where something ends, at an instant such as 00:00 on 25 Dec: the day it closes, "24 Dec". */
export const ukEndDate = (iso, now = Date.now()) => show(endParts(iso), now);

/** Always with the year: "24 Nov 2027". */
export const ukDateYear = (iso) => withYear(ukParts(iso));

/** The day something ends, always with the year: "31 Aug 2027". */
export const ukEndDateYear = (iso) => withYear(endParts(iso));

/** "November 2026", for the history's month picker, from a month key such as "2026-11". */
export function monthName(key) {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(String(key ?? ''));
  return match ? `${LONG[Number(match[2]) - 1]} ${match[1]}` : '';
}

function dayOf(key, months) {
  const match = /^\d{4}-(0[1-9]|1[0-2])-(\d{2})$/.exec(String(key ?? ''));
  return match ? `${Number(match[2])} ${months[Number(match[1]) - 1]}` : '';
}
/** "3 Nov" for a day key such as "2026-11-03"; and "3 November", which never breaks at the end of a line. */
export const dayName = (key) => dayOf(key, SHORT);
export const longDayName = (key) => dayOf(key, LONG).replace(' ', '\u00a0');

/** The UK calendar day of an instant as a key such as "2026-11-24". */
export function ukDayKey(now = Date.now()) {
  const day = ukParts(new Date(now).toISOString());
  return `${day.year}-${String(day.month).padStart(2, '0')}-${String(day.day).padStart(2, '0')}`;
}

/** Whole days from `now` to `iso`, rounded up; 0 when it has passed or can't be read. */
export function daysUntil(iso, now = Date.now()) {
  const left = Date.parse(iso) - now;
  return Number.isFinite(left) && left > 0 ? Math.ceil(left / DAY) : 0;
}

const dayNumber = (day) => Date.UTC(day.year, day.month - 1, day.day) / DAY;

/**
 * Whole UK days from today to the day an end closes: 0 on that last day (and after it), null when there is no end to read.
 * It is the count the server sends as trial_days_left, for when it doesn't.
 */
export function daysToEnd(iso, now = Date.now()) {
  const last = endParts(iso);
  const today = ukParts(now);
  return last && today ? Math.max(0, dayNumber(last) - dayNumber(today)) : null;
}

/** A trial's days left: the server's count when it sends one, else worked out from the plan's end; null when neither is known. */
export const trialDays = (me, now = Date.now()) => me.trialDaysLeft ?? daysToEnd(me.plan?.periodEnd, now);

/** When early access ends: the server's `earlyAccessUntil` (its last day), else the plan's end instant. */
export const earlyEnd = (me) => me.earlyAccessUntil ?? me.plan?.periodEnd ?? null;
