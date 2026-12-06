// The join page's rules, with no UI (Phase 1.51, S4.4; design §3.6, SOT-5): which token to use, and what the page
// shows for everything the server can say. Pure, so the state map is tested.
// Area: organizations

import { JOIN } from './orgWords';
import { formatDate } from './orgRules';

const TOKEN = /^[A-Za-z0-9_-]{1,256}$/; // what a link's token is made of (URL-safe base64)

/**
 * Which token the page uses and whether to keep it for this tab. The address's own wins (and is kept); a fragment that
 * isn't a token is no token, and clears any old one; with no fragment the tab's kept one is used.
 */
export function chooseToken(hash, kept) {
  const fromAddress = String(hash || '').replace(/^#/, '');
  if (fromAddress) return TOKEN.test(fromAddress) ? { token: fromAddress, keep: true } : { token: '', keep: false };
  return { token: TOKEN.test(kept || '') ? kept : '', keep: false };
}

// The server's refusals of a join, each to what the page shows (SOT-5's table).
const REFUSED = {
  INVITE_NOT_FOUND: 'not-found',
  INVITE_USED: 'used',
  INVITE_EXPIRED: 'expired',
  INVITE_CANCELLED: 'cancelled',
};
const BY_STATE = { used: 'used', expired: 'expired', cancelled: 'cancelled' };

/**
 * What the join page shows (design §3.6), from what's known:
 * - `preview`: null while it loads, else the link's preview;
 * - `account`: null signed out, or { teacher } signed in;
 * - `organization`: the teacher's own organisation { id, name, role } or null once read, undefined while it isn't;
 * - `refusal`: what the last Join answered, { code, organization }, if it was refused.
 * Returns { kind, organization? } where kind is loading, not-found, used, expired, cancelled, already-here, other-org,
 * join (signed in) or sign-up (signed out).
 */
export function joinState({ preview, account = null, organization, refusal = null }) {
  if (Object.hasOwn(REFUSED, refusal?.code)) return { kind: REFUSED[refusal.code] };
  if (refusal?.code === 'ALREADY_MEMBER') return { kind: 'already-here', organization: refusal.organization };
  if (refusal?.code === 'ALREADY_IN_ORGANIZATION') return { kind: 'other-org', organization: refusal.organization };
  if (!preview) return { kind: 'loading' };
  if (preview.notFound) return { kind: 'not-found' };
  if (account?.teacher && organization === undefined) return { kind: 'loading' }; // their organisation isn't read yet
  // An account already in this organisation always gets "already in", whatever the link's state, so opening your own
  // used link never looks like a failure.
  if (organization && organization.id === preview.organizationId) return { kind: 'already-here', organization };
  if (Object.hasOwn(BY_STATE, preview.state)) return { kind: BY_STATE[preview.state] };
  if (organization) return { kind: 'other-org', organization };
  return { kind: account ? 'join' : 'sign-up' };
}

/** A final answer for a signed-in person: the page clears the kept token for these (SOT-5, round 2 Q39). */
export const isFinal = (kind) =>
  ['not-found', 'used', 'expired', 'cancelled', 'already-here', 'other-org'].includes(kind);

/** The line under "You're already in ⟨Maple⟩": leave it first, how long the link works, and, for its only admin, who. */
export function otherOrgLine({ joining, current, expiresAt, onlyAdmin }) {
  const until = expiresAt ? formatDate(expiresAt, { long: true }) : '';
  return [JOIN.leaveFirst(joining, current), until ? JOIN.stillWorks(until) : '', onlyAdmin ? JOIN.onlyAdmin : '']
    .filter(Boolean)
    .join(' ');
}
