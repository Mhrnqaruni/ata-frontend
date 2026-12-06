// When the terms dialog is open (Phase 1.53, SOT-10.3, SOT-21.5): while the server says termsNeeded, which it does until Accept or
// Later (then it is quiet for 24 hours), and the person hasn't pressed one of them on this page. Pure, so it is tested.
// Area: settings

/** Whether this account has to accept the terms, as /api/auth/me says. */
export const termsNeeded = (user) => Boolean(user?.termsNeeded);

/** The version to accept, as /api/auth/me names it. */
export const termsVersion = (user) => user?.termsVersion ?? null;

/** The version a sign-up records when its terms box is ticked (the owner's current one; "1" to begin with). */
export const SIGNUP_TERMS_VERSION = '1';

/** Whether the dialog is open: the account needs the terms, and Accept or Later hasn't been pressed on this page. */
export const gateOpen = (user, { closed }) => !closed && termsNeeded(user);
