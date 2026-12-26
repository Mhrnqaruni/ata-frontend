// What every page of the way in needs (Phase 1.71, SOT A-1): the page to go to afterwards, the side that a link named on
// the way here, and whoever is signed in already goes on at once.
// Area: identity

import { useCallback, useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { landing } from '../../services/sides';
import { currentSpace, enterUser } from '../../services/spaces';
import { WIZARD_PATH, returnPath } from '../assessments/wizardDraft';
import { keptVoucher } from '../settings/plans/voucherLink';
import { keepDraftFor } from './signUpDraft';

// The wizard's kept set-up, in the space that this tab opens in for the account (Phase 1.59, SOT-5).
function keptPathFor(user, next, from) {
  if (next !== WIZARD_PATH && from?.pathname !== WIZARD_PATH) return '';
  enterUser(user.id);
  return returnPath(user.id, currentSpace()?.id ?? null);
}

/**
 * { ready, next, search, go }: `ready` once it's known that nobody is signed in, `next` the `?next=` value, and `go(user)`
 * leads a signed-in person on. While `hold`, the page itself is at work with the new sign-in and says where to go.
 */
export default function useEntry({ hold = false } = {}) {
  const { user, isAuthLoading } = useAuth();
  const navigate = useNavigate();
  const { search, state } = useLocation();
  const [ready, setReady] = useState(!isAuthLoading && !user);
  const next = new URLSearchParams(search).get('next');
  const { from, side } = state ?? {}; // a guard's page, a door's side

  const go = useCallback(
    (account) => {
      keepDraftFor(account.email);
      const voucher = keptVoucher() !== '';
      const { to, state: asked } = landing({
        user: account,
        next,
        from,
        side,
        voucher,
        keptPath: keptPathFor(account, next, from),
      });
      navigate(to, { replace: true, state: asked });
    },
    [navigate, next, from, side]
  );

  // The first time only: signing in here loads the account, too, and the page must keep what was typed.
  useEffect(() => {
    if (!isAuthLoading && !user) setReady(true);
  }, [isAuthLoading, user]);
  useEffect(() => {
    if (user && !isAuthLoading && !hold) go(user);
  }, [user, isAuthLoading, hold, go]);

  return { ready, next, search, go };
}
