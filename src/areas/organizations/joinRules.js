// The join page's rules, with no UI (Phase 1.51, S4.4; design §3.6, SOT-5; Phase 1.66, SOT-4.2): which token and inbox
// proof to use, and what the page shows for everything the server can say. Pure, so the state map is tested.
// Area: organizations

import { JOIN } from './orgWords';
import { formatDate } from './orgRules';

const TOKEN = /^[A-Za-z0-9_-]{1,256}$/; // what a link's token is made of (URL-safe base64)
const PROOF = /^[A-Za-z0-9_-]{22}$/; // the email's inbox proof (Phase 1.66, SOT-5.2): 16 bytes of URL-safe base64

// An address's fragment as { token, proof }: `<token>` (a copied link) or `<token>.<proof>` (the email's), else null.
function readLink(fragment) {
  const [token, proof, ...rest] = fragment.split('.');
  if (!TOKEN.test(token) || rest.length) return null;
  if (proof === undefined) return { token, proof: '' };
  return PROOF.test(proof) ? { token, proof } : null;
}

/**
 * Which token and proof the page uses, { token, proof, keep }, and whether to keep them for this tab. The address's own
 * win and are kept: a bare token clears a kept proof. A fragment that is neither `<token>` nor `<token>.<proof>` is no
 * token, and clears the kept ones; with no fragment the tab's kept ones are used. `proof` is '' for none.
 */
export function chooseToken(hash, kept, keptProof = '') {
  const fromAddress = String(hash || '').replace(/^#/, '');
  if (fromAddress) {
    const link = readLink(fromAddress);
    return link ? { ...link, keep: true } : { token: '', proof: '', keep: false };
  }
  const token = TOKEN.test(kept || '') ? kept : '';
  return { token, proof: token && PROOF.test(keptProof || '') ? keptProof : '', keep: false };
}

/** Whether two addresses are the same, compared as the server does: trimmed and lowercased. An empty one never is. */
export function sameAddress(one, other) {
  const clean = (address) =>
    String(address ?? '')
      .trim()
      .toLowerCase();
  return clean(one) !== '' && clean(one) === clean(other);
}

/**
 * Whether sign-up skips the code (D5, SOT-5.4): only from the email's link (its proof), and only for the address it was
 * sent to, which the server matched to the proof. `join` is useJoinInvite's answer, and `typed` the form's email.
 */
export const skipsCode = (join, typed) =>
  Boolean(join?.proof && join.invitedEmail) && sameAddress(typed, join.invitedEmail);

/**
 * The address sign-in fills in from an invitation (Phase 1.66, F2 and D11): the one it was made for, from the email's
 * link or a copied one, unless the server said it has no account (that one signs up instead); '' for none.
 */
export const signInAddress = (join) => (join?.hasAccount === false ? '' : join?.invitedEmail || '');

// The server's refusals of a join, each to what the page shows (SOT-5's table). PLAN_LIMIT is no free seat (Phase 1.66,
// SOT-4.2), a card that keeps the link.
const REFUSED = {
  INVITE_NOT_FOUND: 'not-found',
  INVITE_USED: 'used',
  INVITE_EXPIRED: 'expired',
  INVITE_CANCELLED: 'cancelled',
  PLAN_LIMIT: 'no-seats',
};
const BY_STATE = { used: 'used', expired: 'expired', cancelled: 'cancelled' };

// What a refused Join leads to, or null when it was a try-again.
function refusedState(refusal) {
  if (Object.hasOwn(REFUSED, refusal?.code)) return { kind: REFUSED[refusal.code] };
  if (refusal?.code === 'ALREADY_MEMBER') return { kind: 'already-here', organization: refusal.organization };
  if (refusal?.code === 'ALREADY_IN_ORGANIZATION') return { kind: 'other-org', organization: refusal.organization };
  return null;
}

// A link that can be used (Phase 1.66 design §3.2). From the email's link, signed out, the main button follows whether
// the invited address has an account; signed in, the alert names it only when the account is another address. A copied
// link names its address too (F2, D11), but not whether it has an account: `hasAccount` is then null, and both ways show.
function usableState(preview, account) {
  const sentTo = preview.invitedEmail || '';
  if (account) return sentTo && !sameAddress(account.email, sentTo) ? { kind: 'join', sentTo } : { kind: 'join' };
  const hasAccount = typeof preview.hasAccount === 'boolean' ? preview.hasAccount : null;
  return sentTo ? { kind: 'sign-up', sentTo, hasAccount } : { kind: 'sign-up' };
}

/**
 * What the join page shows (design §3.6; Phase 1.66 design §3.2), from what's known:
 * - `preview`: null while it loads, else the link's preview;
 * - `account`: null signed out, or { teacher, email } signed in;
 * - `organization`: the teacher's own organisation { id, name, role } or null once read, undefined while it isn't;
 * - `refusal`: what the last Join answered, { code, organization }, if it was refused.
 * Returns { kind, organization?, sentTo?, hasAccount? } where kind is loading, not-found, used, expired, cancelled,
 * already-here, other-org, no-seats, join (signed in) or sign-up (signed out). `sentTo` is the address the email went
 * to: on sign-up for "Sent to" and the main button (with `hasAccount`: true or false from the email's link, null when
 * unknown), and on join only for another address's alert.
 */
export function joinState({ preview, account = null, organization, refusal = null }) {
  const refused = refusedState(refusal);
  if (refused) return refused;
  if (!preview) return { kind: 'loading' };
  if (preview.notFound) return { kind: 'not-found' };
  if (account?.teacher && organization === undefined) return { kind: 'loading' }; // their organisation isn't read yet
  // An account already in this organisation always gets "already in", whatever the link's state, so opening your own
  // used link never looks like a failure.
  if (organization && organization.id === preview.organizationId) return { kind: 'already-here', organization };
  if (Object.hasOwn(BY_STATE, preview.state)) return { kind: BY_STATE[preview.state] };
  if (organization) return { kind: 'other-org', organization };
  if (preview.seatsFull) return { kind: 'no-seats' }; // the members fill the seats: the card, before anyone tries
  return usableState(preview, account);
}

/**
 * A final answer for a signed-in person: the page clears the kept token for these (SOT-5, round 2 Q39). No free seats
 * isn't one: the same link works once a seat is free (Phase 1.66, SOT-4.2).
 */
export const isFinal = (kind) =>
  ['not-found', 'used', 'expired', 'cancelled', 'already-here', 'other-org'].includes(kind);

/** The line under "You're already in ⟨Maple⟩": leave it first, how long the link works, and, for its only admin, who. */
export function otherOrgLine({ joining, current, expiresAt, onlyAdmin }) {
  const until = expiresAt ? formatDate(expiresAt, { long: true }) : '';
  return [JOIN.leaveFirst(joining, current), until ? JOIN.stillWorks(until) : '', onlyAdmin ? JOIN.onlyAdmin : '']
    .filter(Boolean)
    .join(' ');
}
