// What the limit dialog says for a refusal (Phase 1.53, design §3.8; Phase 1.61, design §3.7 and §5 for credits): the title and main
// line for each reason and unit, the "comes back" line, the rows that apply, the admins' names and the footer. Pure.
// Area: settings

import { CREDITS, creditDate, creditEnd } from './creditWords';
import { ukDate } from './dates';
import { papersThatFit } from './fewerHint.js'; // with its extension: FewerHint.jsx sits beside it
import { LIMIT, NOUNS } from './limitWords';

const noun = (unit, n) => (NOUNS[unit] ?? NOUNS.other)[n === 1 ? 0 : 1];
const isCredits = (limit) => limit.unit === 'credits';
const SPENT = ['month', 'day', 'total']; // the reasons that name an amount, as opposed to a plan that ended or a feature that is off

/** "Sam Lee", "Sam Lee and Ana Diaz", "Sam Lee, Ana Diaz and Bo Chan", or three names and a count for more. */
export function joinNames(list) {
  if (list.length <= 1) return list[0] ?? '';
  if (list.length === 2) return `${list[0]}${LIMIT.and}${list[1]}`;
  if (list.length === 3) return `${list[0]}, ${list[1]}${LIMIT.and}${list[2]}`;
  return `${list.slice(0, 3).join(', ')}${LIMIT.others(list.length - 3)}`;
}

// The admins a member can ask: only when the server says to ask one, and the teacher isn't one of them.
function adminsToAsk(limit, you) {
  const who = limit.admins.filter((name) => name !== you);
  if (!limit.choices.includes('ask_admin') || !who.length || who.length < limit.admins.length) return [];
  return who;
}

function mainLine(limit, { orgName, now }) {
  const date = ukDate(limit.resetsAt, now);
  if (isCredits(limit) && SPENT.includes(limit.reason)) {
    const left = orgName ? CREDITS.haveLeftIn(limit.left, orgName) : CREDITS.haveLeft(limit.left);
    return `${CREDITS.needs(limit.needed, limit.flow === 'quick')} ${left}`;
  }
  const need = LIMIT.needs(limit.needed, noun(limit.unit, limit.needed), limit.flow === 'quick');
  if (limit.reason === 'day') return `${need} ${LIMIT.day(limit.left)}`;
  if (limit.reason === 'total') return `${need} ${LIMIT.total(limit.left)}`;
  if (limit.reason === 'plan_ended') return LIMIT.planEnded(orgName);
  if (limit.reason === 'feature_off') return LIMIT.featureOff;
  if (limit.reason === 'seats') return LIMIT.seats;
  return `${need} ${LIMIT.month(limit.left, date)}`;
}

function title(limit) {
  if (LIMIT.titles[limit.reason]) return LIMIT.titles[limit.reason];
  if (isCredits(limit)) return CREDITS.refusalTitle;
  return LIMIT.notEnough(NOUNS[limit.unit]?.[1] ?? NOUNS.other[1]);
}

// When the credits come back (design §5): a month's renewal, a Personal trial's end and what follows, an organisation's trial
// (nothing follows it by itself). { text, link }; the link is "Contact us" and shows only for an admin of that organisation.
function comesBack(limit, { orgName, you, now, credits }) {
  if (!isCredits(limit)) return null;
  if (limit.reason === 'month') {
    return limit.resetsAt ? { text: CREDITS.backMonth(creditDate(limit.resetsAt, now)), link: null } : null;
  }
  if (limit.reason !== 'total' || !credits) return null;
  const end = creditEnd(credits.endsAt, now);
  if (!end) return null;
  if (!orgName) return { text: CREDITS.backTrial(credits.limit, end, credits.after), link: null };
  const who = adminsToAsk(limit, you);
  if (who.length) return { text: CREDITS.orgTrialMember(end, joinNames(who)), link: null };
  return { text: CREDITS.orgTrialAdmin(end, orgName), link: CREDITS.contactUs };
}

// The choices that apply, in the design's order. "Grade up to N papers now" only where papers can be taken out of the upload and
// at least one whole paper fits; "Prepare for N students now" only on feedback for a whole class.
function rows(limit, { contact, payments, papers, you, canPrepare }) {
  const list = [];
  const askAdmin = adminsToAsk(limit, you).length > 0;
  const fits = limit.fits ?? limit.left;
  const fewer = limit.choices.includes('fewer');
  if (fewer && limit.flow === 'prepare_all' && canPrepare && isCredits(limit) && fits >= 1) {
    list.push({ id: 'fewer', title: CREDITS.prepareTitle(fits), line: CREDITS.prepareLine(fits) });
  } else if (fewer && limit.flow === 'batch' && (limit.actionUnit ?? limit.unit) === 'script') {
    const n = papersThatFit(papers, fits);
    if (papers.length) {
      if (n >= 1) list.push({ id: 'fewer', title: CREDITS.fewerTitle(n), line: CREDITS.fewerLine });
    } else if (!isCredits(limit) && limit.left > 0 && limit.needed > limit.left) {
      // The papers aren't known (the wizard publishes them): today's offer, in scripts.
      list.push({ id: 'fewer', title: LIMIT.fewerTitle(limit.left), line: LIMIT.fewerLine(limit.needed - limit.left) });
    }
  }
  if (isCredits(limit)) {
    // Upgrade only while payments are on (test or live); otherwise the way on is to ask us, or an admin of the organisation.
    if (['test', 'live'].includes(payments) && limit.choices.includes('upgrade') && !askAdmin) {
      list.push({ id: 'upgrade', title: CREDITS.upgradeTitle, line: CREDITS.upgradeLine });
    } else if (contact && !['test', 'live'].includes(payments) && !askAdmin) {
      list.push({ id: 'contact', title: CREDITS.contactTitle, line: CREDITS.contactLine });
    }
    return list;
  }
  if (contact && limit.reason === 'seats') list.push({ id: 'contact', title: LIMIT.talkTitle, line: LIMIT.talkLine });
  else if (contact && limit.soft) {
    list.push({ id: 'contact', title: LIMIT.contactTitle, line: LIMIT.contactLine });
  }
  return list;
}

// "Sam Lee and Ana Diaz can upgrade Oak Primary School's plan": for a member, and only when an admin can help.
function adminLine(limit, { orgName, you }) {
  const who = adminsToAsk(limit, you);
  if (!who.length) return null;
  if (isCredits(limit)) return limit.reason === 'total' ? null : CREDITS.askAdmin(joinNames(who));
  return LIMIT.admins(joinNames(who), orgName);
}

// With credits the "comes back" line already gives the date, so the footer is just Close ("Wait until 1 January" read like a
// way to schedule the work). The unit view keeps today's footer.
function footer(limit, now) {
  if (isCredits(limit)) return { id: 'close', label: LIMIT.close };
  if (!limit.choices.includes('wait') || !limit.resetsAt) return { id: 'close', label: LIMIT.close };
  if (limit.reason === 'day') return { id: 'wait', label: LIMIT.waitMidnight };
  return { id: 'wait', label: LIMIT.waitUntil(ukDate(limit.resetsAt, now)) };
}

/**
 * The dialog for `limit` (planLimit's readPlanLimit): { title, main, back, sub, rows: [{ id, title, line }], adminLine,
 * footer: { id, label } }. `orgName` is the organisation's name while the tab works in one, `contact` the support link (or ''),
 * `you` the teacher's own name, so an admin isn't told that admins can help. `papers` are the scripts each paper in the wizard
 * makes, `credits` the plan's credits row (for a trial's end), `payments` the plan read's 'off', 'test' or 'live', `canPrepare`
 * whether the page can prepare fewer students.
 */
export function limitView(
  limit,
  {
    orgName = '',
    contact = '',
    you = '',
    now = Date.now(),
    papers = [],
    credits = null,
    payments = 'off',
    canPrepare = false,
  } = {}
) {
  const upload = (limit.actionUnit ?? limit.unit) === 'script' && ['batch', 'manual', 'quick'].includes(limit.flow); // nothing was sent yet
  const paused = isCredits(limit) && limit.flow === 'handoff'; // Quick paused at the hand-off: its papers are kept
  return {
    title: title(limit),
    main: mainLine(limit, { orgName, now }),
    back: comesBack(limit, { orgName, you, now, credits }),
    sub: upload ? LIMIT.kept : paused ? CREDITS.handoffKept : null,
    rows: rows(limit, { contact, payments, papers, you, canPrepare }),
    adminLine: adminLine(limit, { orgName, you }),
    footer: footer(limit, now),
  };
}
