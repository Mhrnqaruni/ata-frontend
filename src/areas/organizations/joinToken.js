// The invite link's token and the email's inbox proof (Phase 1.51, SOT-5; Phase 1.66, SOT-4.2), kept for this tab only:
// read from the address's fragment on arrival, which then leaves the address bar, so sign-in and sign-up can come back.
// Area: organizations

import { chooseToken } from './joinRules';

const KEY = 'mst-join-token';
const PROOF_KEY = 'mst-join-proof';

function kept(key) {
  try {
    return sessionStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

export const keptToken = () => kept(KEY);

/** The inbox proof kept with the token, or '': only the email's link has one. Sign-out keeps it, as it keeps the token. */
export const keptProof = () => kept(PROOF_KEY);

/** Forgets the link: its token and its proof. */
export function clearJoinToken() {
  try {
    sessionStorage.removeItem(KEY);
    sessionStorage.removeItem(PROOF_KEY);
  } catch {
    /* storage is optional */
  }
}

/**
 * The link for this visit, { token, proof }: the address's, kept for this tab, or the ones kept before; '' for none.
 * A bare token clears a kept proof, and a fragment that is no link clears both.
 */
export function arriveWithToken() {
  const { token, proof, keep } = chooseToken(window.location.hash, keptToken(), keptProof());
  try {
    if (keep) {
      sessionStorage.setItem(KEY, token);
      if (proof) sessionStorage.setItem(PROOF_KEY, proof);
      else sessionStorage.removeItem(PROOF_KEY); // a copied link: no proof goes with its token
    } else if (window.location.hash) {
      clearJoinToken(); // a fragment that isn't a link clears an old one
    }
  } catch {
    /* the link still works for this visit */
  }
  return { token, proof };
}

/** Takes the fragment out of the address bar (and the history entry), so the token isn't left in view or in a log. */
export function hideFragment() {
  if (window.location.hash) {
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  }
}
