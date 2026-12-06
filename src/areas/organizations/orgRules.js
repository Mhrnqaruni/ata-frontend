// The organisation page's rules, with no UI (Phase 1.51, design §3.4 and §3.5): the invite link, days left, the state
// chip of an invite, who may leave, which role can't change, and what a confirmation says. Pure, so each is tested.
// Area: organizations

import { ukDate } from '../settings/dates';
import { CONFIRM, INVITES } from './orgWords';
import { JOIN_PATH } from './paths';
import { SEATS } from './planWords';

const DAY = 24 * 60 * 60 * 1000;

/** The link the admin copies. The page builds it; the token is in the fragment, so it never reaches a server log. */
export const inviteLink = (origin, token) => `${origin}${JOIN_PATH}#${token}`;

/** Whole days left, rounded up (SOT-5, Q47); 0 when the time is gone or unreadable. */
export function daysLeft(expiresAt, now = Date.now()) {
  const left = Date.parse(expiresAt) - now;
  return Number.isFinite(left) && left > 0 ? Math.ceil(left / DAY) : 0;
}

/** A date in the app's en-GB style: "22 Nov 2026", or with `long` "29 November" (no year). */
export function formatDate(value, { long = false } = {}) {
  const date = new Date(value ?? NaN); // no time is no date, not 1 Jan 1970
  if (Number.isNaN(date.getTime())) return '';
  const options = long ? { day: 'numeric', month: 'long' } : { day: 'numeric', month: 'short', year: 'numeric' };
  return date.toLocaleDateString('en-GB', options);
}

/**
 * An invite's chip: { label, color } with a color of 'primary' (waiting), 'success' (used) or none (the rest). With `seats`
 * (plans have launched) a waiting invite says it holds a seat and when it expires.
 */
export function inviteChip(invite, now = Date.now(), { seats = false } = {}) {
  const state = invite.state === 'waiting' && daysLeft(invite.expiresAt, now) === 0 ? 'expired' : invite.state;
  if (state === 'waiting') {
    const label = seats ? SEATS.holds(ukDate(invite.expiresAt, now)) : INVITES.waiting(daysLeft(invite.expiresAt, now));
    return { label, color: 'primary' };
  }
  if (state === 'used') return { label: INVITES.usedBy(invite.usedByName || '', invite.usedByLeft), color: 'success' };
  if (state === 'cancelled') return { label: INVITES.cancelled, color: undefined };
  return { label: INVITES.expired, color: undefined };
}

const adminsIn = (members) => members.filter((member) => member.role === 'admin').length;

/**
 * Why the teacher can't leave, or null when they can (an admin who isn't the last one, or any member): 'only-admin'
 * when other teachers are here to make an admin, and 'only-teacher' when nobody else is.
 */
export function leaveBlock(members) {
  if (adminsIn(members) > 1) return null;
  return members.length > 1 ? 'only-admin' : 'only-teacher';
}

// A name as the server compares one when an organisation is deleted: runs of spaces as one, trimmed, capitals ignored and
// ’ read as '.
const plain = (text) =>
  String(text ?? '')
    .replace(/’/g, "'")
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

/** Whether `typed` is the organisation's name, so Delete organisation can be pressed (an empty box never is). */
export const nameMatches = (typed, name) => plain(typed) !== '' && plain(typed) === plain(name);

/** The last admin's own role can't change: it would leave nobody to manage (LAST_ADMIN). */
export const roleLocked = (member, members) => member.isYou && member.role === 'admin' && adminsIn(members) === 1;

/** What the "Make member" confirmation says: for yourself, or for another admin (with their invites, if they have any). */
export function makeMemberLine(member, orgName) {
  if (member.isYou) return CONFIRM.makeSelfLine(orgName);
  return member.waitingInvites === 0 ? '' : CONFIRM.makeMemberLine;
}
