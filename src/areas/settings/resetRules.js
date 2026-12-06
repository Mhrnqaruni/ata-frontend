// The password-reset page's rules (Phase 1.53, SOT-10.5): the token in the link's fragment, whether the two passwords are
// good to send, and what a refusal means. Pure, so each is tested.
// Area: settings

export const MIN_PASSWORD = 8;

/** The token from a link's fragment ("#abc"), or '' when there is none. */
export const tokenFromHash = (hash) =>
  String(hash ?? '')
    .replace(/^#/, '')
    .trim();

/** Why the two passwords can't be sent yet: 'short', 'mismatch', or null when they can. */
export function passwordProblem(password, again) {
  if (password.length < MIN_PASSWORD) return 'short';
  return password === again ? null : 'mismatch';
}

/** What a refusal of the reset call means: 'too_many' (429), 'invalid' (the link is wrong, old or used), 'weak' (422) or 'failed'. */
export function resetRefusal(status) {
  if (status === 429) return 'too_many';
  if (status === 422) return 'weak';
  if ([400, 401, 403, 404, 410].includes(status)) return 'invalid';
  return 'failed';
}
