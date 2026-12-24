// The files that came with a question, as the server has them: what they're called, and the small picture beside it.
// Area: family

import { useQueries } from '@tanstack/react-query';
import { useAuth } from '../../../hooks/useAuth';
import { sessionGeneration } from '../../../services/queryCache';
import { familyApi, familyKeys } from '../familyApi';

/** The query for one saved photo or file of a child. */
export const materialQuery = (userId, childId, id) => ({
  queryKey: familyKeys.material(sessionGeneration(), userId, childId, id),
  queryFn: ({ signal }) => familyApi.material(childId, id, { signal }),
  staleTime: Infinity, // what's saved never changes
});

/**
 * The files behind these ids as far as they're here, in their order: each with its `materialId` and its place in there
 * (`index`). `waiting`: more are on their way; `all`: every one is here.
 */
export function useAllFiles(childId, ids) {
  const userId = useAuth().user?.id;
  const found = useQueries({ queries: ids.map((id) => materialQuery(userId, childId, id)) });
  const filesOf = ({ data }, at) => (data?.files ?? []).map((file, index) => ({ ...file, materialId: ids[at], index }));
  return {
    files: found.flatMap(filesOf),
    waiting: found.some(({ isPending }) => isPending),
    all: found.every(({ isSuccess }) => isSuccess),
  };
}

/** The files behind these ids, as far as they're here. */
export default function useFiles(childId, ids) {
  return useAllFiles(childId, ids).files;
}
