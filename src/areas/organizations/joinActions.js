// Joining through a link, shared by the invite page and sign-up (Phase 1.51, S4.4; SOT-5): accept the link, read the
// account again, switch into the organisation and open Home, where the welcome card follows.
// Area: organizations

import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useSnackbar } from '../../hooks/useSnackbar';
import { acceptInvite } from '../../services/organizationService';
import { resetTeacherSession } from '../../services/queryCache';
import { chooseSpace, enterUser } from '../../services/spaces';
import { clearJoinToken } from './joinToken';
import { JOIN } from './orgWords';

/**
 * Two moves for a signed-in person:
 * - `join(token, user)` accepts the link and enters the organisation. A parent-only account has teacher mode after it,
 *   so the account is read again first;
 * - `open(user, organization, message)` enters an organisation they're already in.
 * Entering is in this order: the kept token goes, the tab's space is the organisation, the cache starts afresh, and
 * Home opens. This page has no space provider of its own, so it speaks to the store directly.
 */
export default function useJoinActions() {
  const { refreshUser } = useAuth();
  const navigate = useNavigate();
  const { showSnackbar } = useSnackbar();

  const open = useCallback(
    (user, organization, message = '') => {
      clearJoinToken();
      enterUser(user.id);
      resetTeacherSession();
      chooseSpace({ id: organization.id, name: organization.name });
      navigate('/', { replace: true });
      if (message) showSnackbar(message, 'success');
    },
    [navigate, showSnackbar]
  );

  const join = useCallback(
    async (token, user) => {
      const organization = await acceptInvite(token);
      let current = user;
      try {
        current = (await refreshUser()) ?? user;
      } catch {
        /* the account is read again by the next page */
      }
      open(current, organization, JOIN.welcome(organization.name));
      return organization;
    },
    [open, refreshUser]
  );

  return { join, open };
}
