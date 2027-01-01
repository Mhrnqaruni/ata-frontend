// The teacher's drafts as Assessments and Home show them (Phase 1.73, W2): the server's, and the papers that are still on
// the way from this tab.
// Area: assessments

import { useMemo, useSyncExternalStore } from 'react';
import { useTeacherData } from '../../hooks/useTeacherData';
import { withPapers } from './draftList';
import { onPapers, papersOnTheWay } from './sendingPapers';

/** @returns {{ query: object, drafts: object[] }} the server's list as a query, and the drafts to show */
export default function useDrafts() {
  const query = useTeacherData('drafts');
  const papers = useSyncExternalStore(onPapers, papersOnTheWay, papersOnTheWay);
  const drafts = useMemo(() => withPapers(query.data || [], papers), [query.data, papers]);
  return { query, drafts };
}
