// The list of a child's work, 20 at a time, newest first: all of it, one kind, or what has the words that are looked for.
// The last known list shows at once when the parent comes back, and it's asked again then.
// Area: family

import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { useAuth } from '../../../hooks/useAuth';
import { parentApi, parentKeys } from '../parentApi';

const LOOK_AGAIN = 3000; // ms, while something in the list is being made

export default function useWork(childId, { kind = 'all', word = '' } = {}, enabled = true) {
  const userId = useAuth().user?.id;
  return useInfiniteQuery({
    queryKey: parentKeys.work(userId, childId, kind, word),
    // Each page says what it was asked for: the old list stays on the page until the new one is there.
    queryFn: async ({ pageParam, signal }) => ({
      ...(await parentApi.work(childId, { kind, word, before: pageParam }, { signal })),
      kind,
      word,
    }),
    initialPageParam: undefined,
    getNextPageParam: (page) => page.next ?? undefined,
    enabled: !!userId && enabled,
    staleTime: 0,
    gcTime: Infinity, // as Home's: however long the opened page was read, "Back" finds the list and the place in it
    placeholderData: keepPreviousData,
    refetchInterval: (query) =>
      query.state.data?.pages[0]?.items.some((item) => item.state === 'making') ? LOOK_AGAIN : false,
  });
}
