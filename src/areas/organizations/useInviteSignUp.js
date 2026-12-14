// Sign-up from an invite link (Phase 1.51; Phase 1.66, SOT-5.4, design §3.3): the invited address filled in, the code
// skipped for it with the email's proof, and the way into the organisation once the account is made.
// Area: organizations

import { useCallback, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { clearSignupDraft } from '../../components/auth/codeRules';
import { authError } from '../../services/authErrors';
import { codeOf, signUpFromInvite } from '../../services/organizationService';
import useJoinActions from './joinActions';
import { skipsCode } from './joinRules';
import { JOIN } from './orgWords';
import { JOIN_PATH } from './paths';
import useInvitedEmail from './useInvitedEmail';

const SIGN_IN_PATH = `/login?next=${JOIN_PATH}`;
// Refusals that come before any account is made, which the form shows as register's are: ACCOUNT_EXISTS (with Sign in
// instead), the reserved address, a 422 and too many tries. One with no sentence gets register's own words (authService).
const ON_THE_FORM = [400, 422, 429];
const REGISTER_FAILED = 'Registration failed. Please try again.';

/**
 * For useJoinInvite's `join`, the form's `details` ({ fullName, email, password }) with `setDetails`, and the sign-in's
 * `login`:
 * - `skips`: the next press makes the account and joins with no code (D5): from the email's link, for its address;
 * - `createAndJoin(account)`: that press, with register's body. It answers false when the server doesn't confirm the
 *   proof (INVITE_NOT_PROVEN), so the form goes on as today, with the code; a refusal the form shows is thrown;
 * - `signInAndJoin()`: after any other sign-up from an invitation, sign in and join at once (Phase 1.51).
 * The invited address fills the empty email field, unless it already has an account (that one signs in instead).
 */
export default function useInviteSignUp({ join, details, setDetails, login }) {
  const navigate = useNavigate();
  const { join: joinOrganization, open } = useJoinActions();
  const [unproven, setUnproven] = useState(false); // the server refused the proof: the code step from then on
  const fill = useCallback((email) => setDetails((now) => ({ ...now, email })), [setDetails]);
  useInvitedEmail(join.hasAccount ? '' : join.invitedEmail, details.email, fill);

  // Signs in with the typed details: the account, or null when that didn't work.
  async function signIn() {
    try {
      return await login(details.email, details.password);
    } catch {
      return null;
    }
  }

  // If the sign-in fails, the sign-in page says "Sign in to join ..."; if joining fails, the person stays signed in and
  // the invite page's card says why.
  async function signInAndJoin() {
    const current = await signIn();
    if (!current) {
      navigate(SIGN_IN_PATH, { replace: true });
      return;
    }
    try {
      await joinOrganization(join.token, current);
    } catch {
      navigate(JOIN_PATH, { replace: true });
    }
  }

  async function createAndJoin(account) {
    let organization;
    try {
      organization = await signUpFromInvite(account, join.token, join.proof);
    } catch (error) {
      if (codeOf(error) === 'INVITE_NOT_PROVEN') {
        setUnproven(true);
        return false;
      }
      if (ON_THE_FORM.includes(error?.response?.status)) throw authError(error, REGISTER_FAILED);
      // Refused after the account was made (no free seat, a try-again), or no answer, so it may be there (SOT-5.4): sign
      // in if it can, and the invite page shows its card, signed in or out. The kept link stays.
      await signIn();
      navigate(JOIN_PATH, { replace: true });
      return true;
    }
    clearSignupDraft();
    const current = await signIn();
    if (current) open(current, organization, JOIN.welcome(organization.name));
    else navigate(SIGN_IN_PATH, { replace: true }); // joined: signing in brings them back to "You're already in"
    return true;
  }

  return { skips: !unproven && skipsCode(join, details.email), createAndJoin, signInAndJoin };
}
