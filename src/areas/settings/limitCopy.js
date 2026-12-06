// What the limit dialog says for a refusal (Phase 1.53, design §3.8 with design §0): the title and main line for each reason and
// unit, the rows that apply, the admins' names and the footer. No Upgrade row: it comes with Choose a plan (S12). Pure.
// Area: settings

import { ukDate } from './dates';
import { LIMIT, NOUNS } from './limitWords';

const noun = (unit, n) => (NOUNS[unit] ?? NOUNS.other)[n === 1 ? 0 : 1];

/** "Sam Lee", "Sam Lee and Ana Diaz", "Sam Lee, Ana Diaz and Bo Chan", or three names and a count for more. */
export function joinNames(list) {
  if (list.length <= 1) return list[0] ?? '';
  if (list.length === 2) return `${list[0]}${LIMIT.and}${list[1]}`;
  if (list.length === 3) return `${list[0]}, ${list[1]}${LIMIT.and}${list[2]}`;
  return `${list.slice(0, 3).join(', ')}${LIMIT.others(list.length - 3)}`;
}

function mainLine(limit, { orgName, now }) {
  const date = ukDate(limit.resetsAt, now);
  const need = LIMIT.needs(limit.needed, noun(limit.unit, limit.needed), limit.flow === 'quick');
  if (limit.reason === 'day') return `${need} ${LIMIT.day(limit.left)}`;
  if (limit.reason === 'total') return `${need} ${LIMIT.total(limit.left)}`;
  if (limit.reason === 'plan_ended') return LIMIT.planEnded(orgName);
  if (limit.reason === 'feature_off') return LIMIT.featureOff;
  if (limit.reason === 'seats') return LIMIT.seats;
  return `${need} ${LIMIT.month(limit.left, date)}`;
}

const title = (limit) => LIMIT.titles[limit.reason] ?? LIMIT.notEnough(NOUNS[limit.unit]?.[1] ?? NOUNS.other[1]);

// The choices that apply, in the design's order. "Grade 10 now" only where scripts can be taken out of the upload.
function rows(limit, contact) {
  const list = [];
  const fewer = limit.choices.includes('fewer') && limit.flow === 'batch' && limit.unit === 'script';
  if (fewer && limit.left > 0 && limit.needed > limit.left) {
    list.push({ id: 'fewer', title: LIMIT.fewerTitle(limit.left), line: LIMIT.fewerLine(limit.needed - limit.left) });
  }
  if (contact && limit.reason === 'seats') list.push({ id: 'contact', title: LIMIT.talkTitle, line: LIMIT.talkLine });
  else if (contact && limit.soft) {
    list.push({ id: 'contact', title: LIMIT.contactTitle, line: LIMIT.contactLine });
  }
  return list;
}

// "Sam Lee and Ana Diaz can upgrade Oak Primary School's plan": for a member, and only when an admin can help.
function adminLine(limit, { orgName, you }) {
  const who = limit.admins.filter((name) => name !== you);
  if (!limit.choices.includes('ask_admin') || !who.length || who.length < limit.admins.length) return null;
  return LIMIT.admins(joinNames(who), orgName);
}

function footer(limit, now) {
  if (!limit.choices.includes('wait') || !limit.resetsAt) return { id: 'close', label: LIMIT.close };
  if (limit.reason === 'day') return { id: 'wait', label: LIMIT.waitMidnight };
  return { id: 'wait', label: LIMIT.waitUntil(ukDate(limit.resetsAt, now)) };
}

/**
 * The dialog for `limit` (api.js's readPlanLimit): { title, main, sub, rows: [{ id, title, line }], adminLine, footer:
 * { id, label } }. `orgName` is the organisation's name while the tab works in one, `contact` the support link (or ''),
 * `you` the teacher's own name, so an admin isn't told that admins can help.
 */
export function limitView(limit, { orgName = '', contact = '', you = '', now = Date.now() } = {}) {
  const upload = limit.unit === 'script' && ['batch', 'manual', 'quick'].includes(limit.flow); // nothing was sent yet
  return {
    title: title(limit),
    main: mainLine(limit, { orgName, now }),
    sub: upload ? LIMIT.kept : null,
    rows: rows(limit, contact),
    adminLine: adminLine(limit, { orgName, you }),
    footer: footer(limit, now),
  };
}
