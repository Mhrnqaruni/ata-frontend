// The list of a child's work, 20 at a time, newest first: all of it, or what has the words that are looked for and what was
// chosen. The last known list shows at once when the parent comes back, and it's asked again then.
// Area: family

import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query';
import { useAuth } from '../../../hooks/useAuth';
import { parentApi, parentKeys } from '../parentApi';

const LOOK_AGAIN = 3000; // ms, while something in the list is being made

/** `asked`: { word, kind, finished, marks, subject, label }, only what there is of it; nothing for the whole list. */
export default function useWork(childId, asked = {}, enabled = true) {
  const userId = useAuth().user?.id;
  return useInfiniteQuery({
    queryKey: parentKeys.work(userId, childId, asked),
    // Each page says what it was asked for: the old list stays on the page until the new one is there.
    queryFn: async ({ pageParam, signal }) => ({
      ...(await parentApi.work(childId, { ...asked, before: pageParam }, { signal })),
      asked,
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
