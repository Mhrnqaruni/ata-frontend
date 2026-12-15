// The reads the Settings pages and the shell share (Phase 1.53, SOT-21.6): the plan of the space this tab works in, with
// its allowances and notices, read once per page and kept for 60 seconds, the usage history, and the plans page's catalogue.
// Area: settings

import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../hooks/useAuth';
import { catalogueKey, getCatalogue, getPlanMe, getUsage, planMeKey, usageKey } from '../../services/plansService';
import { useSpace } from '../organizations/SpaceProvider';

const MINUTE = 60 * 1000;

/**
 * The plan of the space this tab works in. It reads only inside the teacher shell (parent mode has no plan). A failed read
 * is the same as "not launched", so a hiccup never shows a plan screen or an error banner: `me` is null, and `launched`
 * false, until the server says plans have launched.
 */
export function usePlanMe({ spaceId } = {}) {
  const { user } = useAuth();
  const shell = useSpace();
  const own = shell?.space?.id ?? null;
  const asked = spaceId ?? own; // an organisation's plan can be asked for while the tab is in Personal
  const query = useQuery({
    queryKey: planMeKey(user?.id, asked),
    queryFn: ({ signal }) => getPlanMe({ signal, spaceId: asked === own ? undefined : asked }),
    enabled: Boolean(user?.id && shell),
    staleTime: MINUTE,
  });
  const launched = Boolean(query.data?.launched);
  return { query, me: launched ? query.data : null, launched, contact: query.data?.contact ?? '' };
}

/** One kind of plan from the catalogue ('personal' or 'organization'), for the plans page (Phase 1.67, SOT-7.3). */
export function useCatalogue(kind) {
  const { user } = useAuth();
  return useQuery({
    queryKey: catalogueKey(user?.id, kind),
    queryFn: ({ signal }) => getCatalogue(kind, { signal }),
    enabled: Boolean(user?.id),
    staleTime: 5 * MINUTE,
  });
}

/** The usage history, for the Usage section only (the last `months` months, newest first). */
export function useUsage(months = 12) {
  const { user } = useAuth();
  const shell = useSpace();
  return useQuery({
    queryKey: usageKey(user?.id, shell?.space?.id, months),
    queryFn: ({ signal }) => getUsage({ months }, { signal }),
    enabled: Boolean(user?.id && shell),
    staleTime: MINUTE,
  });
}
