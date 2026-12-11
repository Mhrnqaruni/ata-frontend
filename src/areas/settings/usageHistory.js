// What the History card shows (Phase 1.53, design §3.5): months, a month's units, a bar for each day, the assessments; Phase 1.61
// adds "Where your credits went" (design §3.4). Pure, so it is tested without a page.
// Area: settings

import { CREDITS } from './creditWords';
import { dayName, monthName, ukDayKey } from './dates';
import { HISTORY, USAGE } from './usageWords';

/** The months the picker offers: the last 12, newest first. */
export const HISTORY_MONTHS = 12;

/** The picker's options: [{ value: '2026-11', label: 'November 2026' }], newest first. */
export function monthOptions(usage) {
  return (usage?.months ?? [])
    .slice(0, HISTORY_MONTHS)
    .map((row) => ({ value: row.month, label: monthName(row.month) }));
}

const UNIT_ORDER = ['script', 'assessment', 'feedback_document', 'quiz_ai', 'other'];

/** A month's units, in teachers' words: [{ unit, label, used }], the five of them, with none used as 0. */
export function kindRows(month) {
  return UNIT_ORDER.map((unit) => ({ unit, label: USAGE.units[unit], used: month?.units?.[unit] ?? 0 }));
}

const pad = (n) => String(n).padStart(2, '0');

/** How many days of a month (key "2026-11") to draw: all of them, or up to today (a key such as "2026-11-24"). */
export function daysToDraw(key, today = ukDayKey()) {
  const match = /^(\d{4})-(\d{2})$/.exec(String(key ?? ''));
  const now = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(today));
  if (!match) return 0;
  const [year, month] = [Number(match[1]), Number(match[2])];
  const length = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const current = now && Number(now[1]) === year && Number(now[2]) === month;
  return current ? Math.min(length, Number(now[3])) : length;
}

/**
 * The chart for one month: { bars: [{ day, label, scripts, height }], peak }, a bar for each day drawn (none used is 0),
 * with `height` as a percentage of the busiest day. `peak` is that busiest day, for the y label.
 */
export function chartBars(month, today = ukDayKey()) {
  const key = month?.month ?? '';
  const used = new Map((month?.days ?? []).map((row) => [row.day, row.scripts]));
  const days = Array.from({ length: daysToDraw(key, today) }, (_, index) => `${key}-${pad(index + 1)}`);
  const peak = Math.max(0, ...days.map((day) => used.get(day) ?? 0));
  const bars = days.map((day) => {
    const scripts = used.get(day) ?? 0;
    return { day, label: dayName(day), scripts, height: peak > 0 ? Math.round((scripts / peak) * 100) : 0 };
  });
  return { bars, peak };
}

/** The tooltip of one bar: "3 Nov: 24 scripts". */
export const barTip = (bar) => HISTORY.tip(bar.label, bar.scripts);

const SHOWN = 10;

/** The by-assessment rows: the first ten, or all of them; `more` says whether Show all has anything to add. */
export function assessmentRows(month, all = false) {
  const rows = month?.assessments ?? [];
  return { rows: all ? rows : rows.slice(0, SHOWN), more: !all && rows.length > SHOWN };
}

// ── Where your credits went (Phase 1.61, SOT-7, design §3.4) ─────────────────────────────────────

const ACTION_ORDER = ['script', 'feedback_document', 'quiz_ai', 'assessment', 'other'];

/**
 * This month by action: { name: 'December', rows: [{ unit, name, count, credits }] }, with the count as the hint ("96 scripts").
 * Actions that cost nothing aren't listed, so an empty month has no rows. The month is the current UK month, whatever the
 * newest month in the answer is.
 */
export function creditMonth(usage, today = ukDayKey()) {
  const key = today.slice(0, 7);
  const month = (usage?.months ?? []).find((row) => row.month === key);
  const rows = ACTION_ORDER.map((unit) => ({
    unit,
    name: CREDITS.actions[unit].name,
    count: CREDITS.actions[unit].count(month?.units?.[unit] ?? 0),
    credits: month?.credits?.units?.[unit] ?? 0,
  })).filter((row) => row.credits > 0);
  return { name: monthName(key).split(' ')[0], rows };
}

/**
 * "Last 12 months": the months since credits started (those whose `credits` isn't null), newest first, up to 12: [{ month, label:
 * 'Dec', total, fill }]. `fill` is the bar's width as a percentage of the monthly amount (the meter's `limit`), at most 100, so this
 * month's row matches the meter; with an amount of 0 (an ended organisation) it is null and there are no bars.
 */
export function creditMonths(usage, limit) {
  return (usage?.months ?? [])
    .filter((row) => row.credits)
    .slice(0, HISTORY_MONTHS)
    .map((row) => ({
      month: row.month,
      label: monthName(row.month).slice(0, 3),
      total: row.credits.total,
      fill: limit > 0 ? Math.min(100, Math.round((row.credits.total / limit) * 100)) : null,
    }));
}
