// The school's words for a refused code or account (Phase 1.65's, components/auth/codeRules.js), in the shape that both
// sides' pages use: { code, again, exists, top } and { email, top, off } (Phase 1.71).
// Area: identity

import * as rules from '../../components/auth/codeRules.js';

/** A refused account. `sentAgain`: a second code was sent, so a wrong one may be the first. */
export function createRefusal(error, { sentAgain = false } = {}) {
  const { place, words, lock, signIn } = rules.registerRefusal(error, { sentAgain });
  if (signIn) return { exists: true };
  return place === 'field' ? { code: words, again: lock } : { top: words };
}

/** A code that couldn't be sent. */
export function sendRefusal(error) {
  const { kind, words, off = false } = rules.sendRefusal(error);
  return kind === 'email' ? { email: words, off } : { top: words, off };
}
