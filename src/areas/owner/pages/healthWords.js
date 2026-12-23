// System health's words (Phase 1.69, design.md §3.2, §4, §5), from GET /api/owner/health: the header's line, the
// banner and each card's rows. Each value has its own time; one the last check didn't reach says "Couldn't check".
// Area: owner

import { count, fullDay, sentenceCase, time } from '../format.js';

export const CHECKER = 'Health checker';
export const COULDNT = "Couldn't check";
const EVERY_MINUTE = 'Checked every minute';
const STALE_TODO = 'What to do: check its cron line on the server, or whether the disk is full.';
const NEVER_RUN =
  "The health checker hasn't reported yet. What to do: check its cron line, and the folder it writes to.";
const hourMinute = new Intl.DateTimeFormat('en-GB', {
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
  timeZone: 'UTC',
});

// A short span: "40 s", "12 min", "8 h", "2 h 14 min", "4 d" or "4 d 2 h" (design §5), with no-break spaces, so a
// number never ends a line without its unit.
const NB = '\u00a0';
export function span(seconds) {
  if (seconds === null || seconds === undefined || !Number.isFinite(Number(seconds))) return '—';
  const whole = Math.max(0, Math.floor(seconds));
  if (whole < 60) return `${whole}${NB}s`;
  if (whole < 3600) return `${Math.floor(whole / 60)}${NB}min`;
  if (whole < 86400) {
    const minutes = Math.floor((whole % 3600) / 60);
    return `${Math.floor(whole / 3600)}${NB}h${minutes ? `${NB}${minutes}${NB}min` : ''}`;
  }
  const hours = Math.floor((whole % 86400) / 3600);
  return `${Math.floor(whole / 86400)}${NB}d${hours ? `${NB}${hours}${NB}h` : ''}`;
}

const secondsSince = (iso, now) => (now - Date.parse(iso)) / 1000;

// The checker has never reported: no report, or one without a time.
const neverRan = (health) => Boolean(health) && (health.never_run || !health.checked_at);

// A time today is "09:14"; another day's is "20 Dec, 09:14". In UTC, as the rest of the panel.
export function at(iso, now = Date.now()) {
  const date = new Date(iso || NaN);
  if (Number.isNaN(date.getTime())) return '—';
  const today = new Date(now).toISOString().slice(0, 10);
  return date.toISOString().slice(0, 10) === today ? hourMinute.format(date) : time(iso);
}

// The header's line: "Checked every minute · last check 40 s ago", or "Not checked yet" before the first report
// (design §5); while the page loads or can't load, "Checked every minute".
export function subtitle(health) {
  if (neverRan(health)) return 'Not checked yet';
  return Number.isFinite(health?.age_s) ? `${EVERY_MINUTE} · last check ${span(health.age_s)} ago` : EVERY_MINUTE;
}

// The history's empty line: a quiet month, or no checks at all yet, never a clean month nobody checked (design §5).
export const historyEmpty = (health) => (neverRan(health) ? 'No checks yet.' : 'No problems in the last 30 days.');

// The warning above the cards, only while the last check is over 3 minutes old, or there's none (design §3.2, item 2).
export function banner(health, now = Date.now()) {
  if (!health) return null;
  if (neverRan(health)) return NEVER_RUN;
  if (!health.stale) return null;
  const when = `${at(health.checked_at, now)} (${span(health.age_s)} ago)`;
  return `The health checker hasn't reported since ${when}, so this page may be out of date. ${STALE_TODO}`;
}

const LEVELS = ['down', 'warning', 'info'];

// One open problem: its chip, its line, "since 17 Dec, 09:13 (4 d)", its effect and what to do, which the page shows
// after its own "What to do:" label (design §3.2, §3.3). An AI's problem also has a link to where to do it, and `when`,
// the Overview's second line, says the action first: "Add credit · since 22 Dec, 00:31 (3 h)" (Phase 1.70, §3.9, §5.7).
export function problemRow(problem, now = Date.now()) {
  const since = problem.since ? `since ${time(problem.since)} (${span(secondsSince(problem.since, now))})` : '';
  const { label, address } = problem.link || {};
  return {
    key: `${problem.kind}/${problem.part}/${problem.line}`,
    state: LEVELS.includes(problem.severity) ? problem.severity : 'warning',
    line: problem.line,
    since,
    when: [problem.action, since].filter(Boolean).join(`${NB}· `),
    effect: problem.effect || '',
    todo: problem.todo ? sentenceCase(problem.todo) : '',
    link: address ? { label, address, outside: !address.startsWith('/') } : null,
  };
}

// Info asks nothing of anybody: it's listed last, and the Needs attention tile doesn't count it (Phase 1.70, §3.9).
export const isInfo = (problem) => problem.severity === 'info';

// On this page the checker's own problem is the banner only; the Overview and Needs attention list it (§3.2, item 2).
export const pageProblems = (health) => (health?.problems || []).filter((problem) => problem.kind !== 'checker');

// Open problems with none: all clear, unless the report is stale or missing, when no one can say. An AI that has just
// fallen silent, or that the owner has switched off, is no problem, but then not all parts work (Phase 1.70, §3.9).
export function noProblems(health, now = Date.now()) {
  if (!health?.stale) {
    const working = partRows(health, now).every((part) => part.state === 'ok');
    return { clear: true, text: working ? 'All parts working' : 'No open problems' };
  }
  return {
    clear: false,
    text: health.checked_at ? `${COULDNT} · last ${at(health.checked_at, now)}: none open` : COULDNT,
  };
}

// Each part: its chip, "since 21 Dec, 09:31" and one line of detail. A part the last check didn't reach says "Couldn't
// check" and when it was last checked, with no old detail shown as current (R1-Q20).
export function partRows(health, now = Date.now()) {
  return (health?.parts || []).map((part) => {
    if (part.part === CHECKER) return checkerRow(health, part);
    if (!part.current) {
      const last = part.checked_at ? `Last checked ${at(part.checked_at, now)}` : '';
      return { part: part.part, state: 'unknown', since: last, detail: '' };
    }
    return { part: part.part, state: part.state, since: sinceOf(part.since), detail: part.detail || '' };
  });
}

const sinceOf = (iso) => (iso ? `since ${time(iso)}` : '');

// The Health checker's line is its last check and its ping to the outside watcher, Healthchecks.io: a failed ping is a
// Warning, and a stale report means it's down, as the banner says.
function checkerRow(health, part) {
  const last = `Last check ${span(health.age_s)} ago`;
  if (health.stale) return { part: part.part, state: 'down', since: sinceOf(health.checked_at), detail: last };
  const ping = health.ping;
  if (!ping) return { part: part.part, state: part.state, since: sinceOf(part.since), detail: last };
  if (ping.reached) {
    return {
      part: part.part,
      state: part.state,
      since: sinceOf(part.since),
      detail: `${last} · outside watcher pinged`,
    };
  }
  // Its since is the part's state's, which a failed ping doesn't move, so the warning has none.
  const state = part.state === 'ok' ? 'warning' : part.state;
  return { part: part.part, state, since: '', detail: `${last} · outside watcher not reached` };
}

// While the whole report is out of date, Waiting work and Limits say so once, under the card's title (design §4).
export const staleLine = (health, now = Date.now()) =>
  health?.stale && !neverRan(health) ? `${COULDNT} · last ${at(health.checked_at, now)}` : null;

// A value as shown: its words, whether it's over its alert line, and quiet (ink-3) when the last check didn't reach it,
// then with its last value and time ("Couldn't check · last 09:12: 3"), or in a stale report, under the card's line,
// the last value alone. Never 0, and never an old number as current.
function valueOf(item, words, last, now, stale) {
  if (!item || item.value === null || item.value === undefined) return { value: COULDNT, quiet: true, over: false };
  if (!item.current) {
    if (stale) return { value: last(item, now), quiet: true, over: false };
    const before = item.checked_at ? ` · last ${at(item.checked_at, now)}: ${last(item, now)}` : '';
    return { value: `${COULDNT}${before}`, quiet: true, over: false };
  }
  return { value: words(item, now), quiet: false, over: item.over === true };
}

const WAITS = [
  ['marking', 'Marking jobs waiting'],
  ['typed_answers', 'Typed answers waiting for the AI'],
  ['homework', 'Homework past its deadline, still open'],
  ['emails', 'Emails waiting to send'],
];
const waitCount = (wait) => (wait.value ? count(wait.value) : 'None');
const waitWords = (wait) =>
  wait.value && Number.isFinite(wait.oldest_s)
    ? `${count(wait.value)} · oldest ${span(wait.oldest_s)}`
    : waitCount(wait);

// Waiting work: "None", or "3 · oldest 12 min"; each turns warn past its alert line, 10 minutes (design §5).
export const waitRows = (health, now = Date.now()) =>
  WAITS.map(([key, label]) => ({
    key,
    label,
    ...valueOf(health?.waits?.[key], waitWords, waitCount, now, health?.stale === true),
  }));

const ofLimit = (item) =>
  item.limit === null || item.limit === undefined ? count(item.value) : `${count(item.value)} of ${count(item.limit)}`;
const share = (value) => `${Math.round(Number(value))}%`;
const LIMITS = [
  ['connections_account', 'Database connections, app account', ofLimit],
  ['connections_all', 'Database connections, all', ofLimit],
  ['disk', 'Disk', (item) => `${share(item.value)} used`],
  ['memory', 'Memory', (item) => `${share(item.value)} free`],
  ['backup', 'Last backup', (item, now) => `${time(item.value)} (${span(secondsSince(item.value, now))} ago)`],
  ['certificate', 'Certificate', (item) => `valid until ${fullDay(item.value)}`],
];

// Limits (design §5). Memory has no alert line yet, so it never shows warn; under the app account's connections, each
// part's share.
export function limitRows(health, now = Date.now()) {
  return LIMITS.map(([key, label, words]) => {
    const item = health?.limits?.[key];
    const row = { key, label, ...valueOf(item, words, words, now, health?.stale === true) };
    if (key === 'memory') row.over = false;
    if (key === 'connections_account' && item?.current) row.note = connectionShares(item.by_process);
    return row;
  });
}

const SHARES = ['App server', 'Background helper', 'Parent parts', CHECKER];

// "App server 5 · Background helper 1 · Parent parts 3 · Health checker 1": who holds the app account's connections,
// so the next incident shows who held what (design §3.2, §5). The three parent parts are one share.
export function connectionShares(byProcess) {
  const totals = new Map();
  for (const row of byProcess || []) {
    const part = row.part || 'Other';
    const name = part.startsWith('Parent ') ? 'Parent parts' : part;
    totals.set(name, (totals.get(name) || 0) + (Number(row.count) || 0));
  }
  const rank = (name) => (SHARES.includes(name) ? SHARES.indexOf(name) : SHARES.length);
  return [...totals]
    .sort((a, b) => rank(a[0]) - rank(b[0]))
    .map(([name, n]) => `${name} ${count(n)}`)
    .join(' · ');
}

// The history's Lasted: how long it lasted, or "Still open" in warn ink (design §3.2, item 6). A date's reminder is over
// once it's told, so it has no length (Phase 1.70).
export function lasted(incident) {
  if (!incident.closed_at) return { text: 'Still open', tone: 'warn' };
  if (incident.kind === 'ai_date') return { text: '—', tone: 'quiet' };
  return { text: span((Date.parse(incident.closed_at) - Date.parse(incident.opened_at)) / 1000) };
}

// Was anyone told? The first alert email's time, "Trying again", "Failed", or "Not emailed" when none was due: the
// release's quiet window held it, or one for the same kind and part went in the last hour (design §3.2, item 6).
export function emailed(incident) {
  const first = (incident.emails || []).find((email) => email.type === 'problem');
  if (first?.result === 'sent') return { text: time(first.at) };
  if (first?.result === 'trying') return { text: 'Trying again', tone: 'quiet' };
  if (first?.result === 'failed') return { text: 'Failed', tone: 'warn' };
  return { text: 'Not emailed', tone: 'quiet' };
}
