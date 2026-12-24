// A child's test as the server has it (Phase 1.71's follow-up, C7), and looked at again while it's being marked.
// Area: family

import { useCallback, useMemo, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../../hooks/useAuth';
import { isRunning } from '../familyWords';
import { takeNewer } from '../result/takeNewer';
import { testApi, testKey } from './testApi';

const LOOK_AGAIN = 1000; // ms between two looks while it's being marked

/**
 * The query, with `take(state)` for the state that every change gives back. `before` is the marking that was done already
 * when this visit began, as the first reading in it says: what an earlier visit left behind may be older.
 */
export default function useTest(child, testId) {
  const userId = useAuth().user?.id;
  const key = useMemo(() => testKey(userId, child.id, testId), [userId, child.id, testId]);
  const query = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => testApi.read(child.id, testId, { signal }),
    refetchOnMount: 'always',
    refetchInterval: ({ state }) => (isRunning(state.data?.marking) ? LOOK_AGAIN : false),
  });
  const begin = useRef({ before: '', read: false });
  const marking = query.data?.marking;
  if (!begin.current.read)
    begin.current = { before: marking?.status === 'completed' ? marking.id : '', read: query.isFetchedAfterMount };
  const take = useCallback((state) => takeNewer(key, state, { userId, childId: child.id }), [key, userId, child.id]);
  return { ...query, take, userId, before: begin.current.before };
}
