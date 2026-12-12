// The teacher shell's space (Phase 1.51, S4.1): the space this tab works in, the teacher's spaces from the server,
// and switchSpace, the one way to change space. It opens the X-MST-Space header while the shell is mounted.
// Area: organizations

import {
  Fragment,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { useSnackbar } from '../../hooks/useSnackbar';
import { confirmLeave } from '../../components/review/useLeaveGuard';
import { getMembers, getSpaces, refreshSpaces, spacesKey } from '../../services/organizationService';
import { resetTeacherSession, sessionGeneration } from '../../services/queryCache';
import {
  PERSONAL,
  chooseSpace,
  currentSpace,
  endSpace,
  enterUser,
  landingPath,
  onSpaceEnded,
  openShell,
  subscribeSpace,
} from '../../services/spaces';
import OtherSpaceNotice from './OtherSpaceNotice';
import { rememberOrganization } from './otherSpace';
import RemovedDialog from './RemovedDialog';
import { SPACES } from './words';

const SpaceContext = createContext(null);

/** The shell's space (see SpaceProvider); null outside the teacher shell, such as in parent mode: no space items. */
export const useSpace = () => useContext(SpaceContext);

// Switching clears the page the teacher last had open in teacher mode, so Parent mode and back can't reopen an item
// from the other space (SOT-2, Q14). ModeSwitch keeps it under this key.
function forgetRoute(userId) {
  try {
    sessionStorage.removeItem(`mst.route.${userId}.teacher`);
  } catch {
    /* storage is optional */
  }
}

/**
 * Holds { space, organization, known, isAdmin, switchSpace, pageKey }:
 * - space: { id, name } of this tab; id is null in Personal;
 * - organization: { id, name, role } of the teacher's organisation, or null (not in one, or not known yet);
 * - switchSpace(spaceId, { reopen, to, name, message }): the leave guard, then a fresh start in the new space, then
 *   the same section's main page (reopen keeps this page; `to` names another). Resolves true once it has switched,
 *   and throws when the organisation can't be read or isn't theirs any more.
 */
export function SpaceProvider({ children }) {
  const { user } = useAuth();
  const userId = user?.id;
  const navigate = useNavigate();
  const { showSnackbar } = useSnackbar();
  enterUser(userId); // before the first read, so the first render already has this user's space; a repeat does nothing
  const stored = useSyncExternalStore(subscribeSpace, currentSpace);
  const [removed, setRemoved] = useState(null);
  useLayoutEffect(() => openShell(), []);

  const spaces = useQuery({
    queryKey: spacesKey(userId),
    queryFn: ({ signal }) => getSpaces({ signal }),
    enabled: Boolean(userId),
    refetchInterval: 30000, // another admin's rename shows within 30 seconds (SOT-4)
    refetchIntervalInBackground: false,
  });
  const data = spaces.data ?? null;
  // The server's word wins. Until it answers, the stored space stands in, so the phone bar already has a name.
  const organization = useMemo(
    () =>
      data ? data.organization : stored.id ? { id: stored.id, name: stored.name || SPACES.unnamed, role: null } : null,
    [data, stored]
  );
  const space = useMemo(
    () => (stored.id && organization?.id === stored.id ? { id: stored.id, name: organization.name } : stored),
    [stored, organization]
  );

  // The organisation's look (SOT-6): <html data-space="org"> while this tab works in an organisation. A layout effect from
  // the stored space, so it applies before the first paint. It removes only its own value, never parent mode's "family".
  const inOrganisation = Boolean(space.id);
  useLayoutEffect(() => {
    const root = document.documentElement;
    const clear = () => root.getAttribute('data-space') === 'org' && root.removeAttribute('data-space');
    if (inOrganisation) root.setAttribute('data-space', 'org');
    else clear();
    return clear;
  }, [inOrganisation]);

  // The other-space refusals name the organisation when the tab is in Personal (otherSpace.js).
  useEffect(() => rememberOrganization(data?.organization ?? null), [data]);

  // The server's list is the truth for this tab's space too: an organisation it doesn't list is one the teacher has
  // left or been removed from, or that an admin deleted, and a new name is learned here. To tell which, the organisation
  // is asked about first: a refusal that says it was deleted ends the space itself (api.js), with its own dialog.
  useEffect(() => {
    if (!data || !stored.id) return;
    if (data.organization?.id === stored.id) {
      if (data.organization.name !== stored.name) chooseSpace({ id: stored.id, name: data.organization.name });
      return;
    }
    getMembers(stored.id, { signal: AbortSignal.timeout(5000) })
      .catch(() => {})
      .finally(() => endSpace()); // does nothing when that refusal has ended it already
  }, [data, stored.id, stored.name]);

  // Out of the organisation (a refused call, or the list above): the page was dropped and Personal is open already.
  useEffect(
    () =>
      onSpaceEnded(({ name, saved, silent, deleted }) => {
        navigate('/', { replace: true });
        if (!silent) setRemoved({ name, saved, deleted, open: true });
      }),
    [navigate]
  );

  const switchSpace = useCallback(
    async (spaceId, { reopen = false, to = '', name = '', message = '' } = {}) => {
      const id = spaceId || null;
      if (id === currentSpace().id) return false;
      if (!confirmLeave()) return false; // the review pages' guard for changes that aren't saved
      let orgName = name;
      if (id && !orgName) {
        // Read it again first: the teacher may have left since the list was read, and the name may be old.
        const { organization: fresh } = await getSpaces();
        if (fresh?.id !== id) {
          void refreshSpaces();
          throw new Error('Not in that organisation');
        }
        orgName = fresh.name;
      }
      // In this order, so nothing from the old space shows in the new one: the old data goes, the space changes,
      // and only then does the page move.
      resetTeacherSession();
      chooseSpace(id ? { id, name: orgName } : PERSONAL);
      forgetRoute(userId);
      navigate(
        to || (reopen ? window.location.pathname + window.location.search : landingPath(window.location.pathname))
      );
      showSnackbar(message || (id ? SPACES.nowWorkingIn(orgName) : SPACES.nowPersonal), 'success');
      return true;
    },
    [navigate, showSnackbar, userId]
  );

  const generation = sessionGeneration();
  const value = useMemo(
    () => ({
      space,
      organization,
      known: Boolean(data) || Boolean(stored.id),
      isAdmin: organization?.role === 'admin',
      personalId: data?.personalId ?? null,
      switchSpace,
      pageKey: `${space.id ?? 'personal'}:${generation}`,
    }),
    [space, organization, data, stored.id, switchSpace, generation]
  );

  return (
    <SpaceContext.Provider value={value}>
      {children}
      <RemovedDialog onClose={() => setRemoved((now) => now && { ...now, open: false })} removed={removed} />
    </SpaceContext.Provider>
  );
}

/** Wraps the page, so a switch (or being removed) mounts it afresh and every read starts under the new space. */
export function SpacePage({ children }) {
  const { pageKey } = useSpace();
  return (
    <Fragment key={pageKey}>
      <OtherSpaceNotice />
      {children}
    </Fragment>
  );
}
