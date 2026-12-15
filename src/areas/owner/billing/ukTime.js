// UK time for the billing pages: plan dates, the record and the reset all run on UK time (SOT-20.12 #64), while the
// rest of the panel stays in UTC. Also the two-way change between a UK date-time field and an instant.
// Area: owner

const ZONE = 'Europe/London';
const UTC = 'UTC';
const format = (options, timeZone = ZONE) => new Intl.DateTimeFormat('en-GB', { ...options, timeZone });
const dayFormat = format({ day: 'numeric', month: 'short' });
const yearFormat = format({ day: 'numeric', month: 'short', year: 'numeric' });
const timeFormat = format({ hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
const partsFormat = format({
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});
const plainDay = format({ day: 'numeric', month: 'short' }, UTC);
const plainYear = format({ day: 'numeric', month: 'short', year: 'numeric' }, UTC);

const DATE_ONLY = /^\d{4}-\d\d-\d\d$/;
const asDate = (value) =>
  value instanceof Date ? value : new Date(DATE_ONLY.test(value) ? `${value}T00:00:00Z` : value);

// London's wall-clock parts at an instant, as numbers.
function londonParts(ms) {
  const parts = Object.fromEntries(partsFormat.formatToParts(new Date(ms)).map((part) => [part.type, part.value]));
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

// How far London's clock is ahead of UTC at an instant, in minutes (0 in winter, 60 in summer).
function londonOffset(ms) {
  const p = londonParts(ms);
  const wall = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return Math.round((wall - Math.floor(ms / 1000) * 1000) / 60000);
}

// A day in UK time: "31 Dec" this year, "31 Aug 2027" in another. A date with no time ("2027-08-31") is that day.
export function ukDay(value, now = new Date()) {
  if (!value) return '—';
  const date = asDate(value);
  const plain = DATE_ONLY.test(value);
  const thisYear =
    londonParts(now.getTime()).year === (plain ? date.getUTCFullYear() : londonParts(date.getTime()).year);
  if (plain) return (thisYear ? plainDay : plainYear).format(date);
  return (thisYear ? dayFormat : yearFormat).format(date);
}

// The last UK day before an end. A plan's end is the midnight after its last day, so the day is the one a moment
// before: "2027-01-21T00:00:00Z" is 20 Jan 2027, as the voucher email and the Plan section say (QA Q-S5-1).
export const lastUkDay = (end, now = new Date()) =>
  end ? ukDay(new Date(Date.parse(end) - 1).toISOString(), now) : '—';

// A time in UK time: "1 Dec, 09:30", with the year when it isn't this year.
export const ukTime = (value, now = new Date()) =>
  value ? `${ukDay(value, now)}, ${timeFormat.format(asDate(value))}` : '—';

// The value of a datetime-local field ("2026-12-01T09:30") for an instant, read on London's clock.
export function toLondonField(value) {
  if (!value) return '';
  const p = londonParts(asDate(value).getTime());
  const two = (n) => String(n).padStart(2, '0');
  return `${p.year}-${two(p.month)}-${two(p.day)}T${two(p.hour)}:${two(p.minute)}`;
}

// The instant (an ISO string) for a datetime-local field typed on London's clock; null if it isn't a date-time.
export function fromLondonField(local) {
  const m = /^(\d{4})-(\d\d)-(\d\d)T(\d\d):(\d\d)$/.exec(local || '');
  if (!m) return null;
  const wall = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]));
  // The offset depends on the instant, so take it twice: once for the guess, once for the corrected instant.
  const first = wall - londonOffset(wall) * 60000;
  return new Date(wall - londonOffset(first) * 60000).toISOString();
}

// The first of the month after `now`, in UK time: { iso: "2026-12-01", label: "1 Dec" }. Free's limits change then.
export function nextMonthStart(now = new Date()) {
  const { year, month } = londonParts(now.getTime());
  const next = new Date(Date.UTC(year, month, 1));
  const iso = next.toISOString().slice(0, 10);
  return { iso, label: ukDay(iso, now) };
}

// The UK month an instant falls in, as "2026-11": the month Business, usage and the limits' reset all count in.
export function ukMonth(now = new Date()) {
  const { year, month } = londonParts(now.getTime());
  return `${year}-${String(month).padStart(2, '0')}`;
}
