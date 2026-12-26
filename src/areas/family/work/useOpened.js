// What was opened on this device for a child (newMarks.js), as a set that changes only when the list does.
// Area: family

import { useMemo, useSyncExternalStore } from 'react';
import { useAuth } from '../../../hooks/useAuth';
import { readSeen, subscribeSeen } from '../newMarks';

export default function useOpened(childId) {
  const userId = useAuth().user?.id;
  const seen = useSyncExternalStore(subscribeSeen, () => readSeen(userId, childId));
  return useMemo(() => new Set(seen?.opened ?? []), [seen]);
}
