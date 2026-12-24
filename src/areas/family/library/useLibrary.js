// A school year's books and topics (follow-up, F12): loaded when "Books" or "Topics" opens, and kept for the visit.
// Area: family

import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../../hooks/useAuth';
import { sessionGeneration } from '../../../services/queryCache';
import { familyApi, familyKeys } from '../familyApi';
import { exampleFor } from '../practise/choiceRules';
import { exampleOf } from './libraryRules';

const keyOf = (userId, childId, year) => [...familyKeys.library(sessionGeneration(), userId, childId), year];

export function useLibrary(childId, year) {
  const userId = useAuth().user?.id;
  return useQuery({
    queryKey: keyOf(userId, childId, year),
    queryFn: ({ signal }) => familyApi.library(childId, year, { signal }),
    gcTime: Infinity,
  });
}

/**
 * The example over "What about?": of the child's subject when the year's lists are here already, else the year's
 * own. Nothing is loaded for it.
 */
export function useExample(child) {
  const userId = useAuth().user?.id;
  const queryClient = useQueryClient();
  const lists = queryClient.getQueryData(keyOf(userId, child.id, child.gradeLevel));
  return exampleOf(lists, child.subjects) || exampleFor(child.gradeLevel);
}
