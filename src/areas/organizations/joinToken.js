// The invite link's token, kept for this tab only (Phase 1.51, S4.4; SOT-5): read from the address's fragment on
// arrival, which then leaves the address bar, and kept in sessionStorage so sign-in and sign-up can come back here.
// Area: organizations

import { chooseToken } from './joinRules';

const KEY = 'mst-join-token';

export function keptToken() {
  try {
    return sessionStorage.getItem(KEY) || '';
  } catch {
    return '';
  }
}

export function clearJoinToken() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* storage is optional */
  }
}

/** The token for this visit: the address's, kept for this tab, or the one kept before; '' for none. */
export function arriveWithToken() {
  const { token, keep } = chooseToken(window.location.hash, keptToken());
  try {
    if (keep) sessionStorage.setItem(KEY, token);
    else if (window.location.hash) sessionStorage.removeItem(KEY); // a fragment that isn't a token clears an old one
  } catch {
    /* the link still works for this visit */
  }
  return token;
}

/** Takes the fragment out of the address bar (and the history entry), so the token isn't left in view or in a log. */
export function hideFragment() {
  if (window.location.hash) {
    window.history.replaceState(window.history.state, '', window.location.pathname + window.location.search);
  }
}
