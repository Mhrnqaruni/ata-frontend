// Home's one call for a child (Phase 1.71, design B2). The last known answer stays and shows at once when the parent
// comes back; it's asked again then, and every second only while something is being made.
// Area: family

import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../../hooks/useAuth';
import { parentApi, parentKeys } from '../parentApi';

const WHILE_MAKING = 1000; // ms

export default function useHome(childId) {
  const userId = useAuth().user?.id;
  return useQuery({
    queryKey: parentKeys.home(userId, childId),
    queryFn: ({ signal }) => parentApi.home(childId, { signal }),
    enabled: !!userId && !!childId,
    staleTime: 0,
    gcTime: Infinity, // the last known Home, for as long as this sign-in lasts
    refetchInterval: (query) => (query.state.data?.step?.row === 'making' ? WHILE_MAKING : false),
  });
}
