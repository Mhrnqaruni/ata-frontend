// After the parent's word, or a child's try, the server gives the whole thing back (Phase 1.71's follow-up, D43): the page
// shows it at once, and the lists that have its marks look again.
// Area: family

import { queryClient } from '../../../services/queryCache';
import { parentKeys } from '../parentApi';

const LISTS = ['home', 'work', 'activities']; // by the key's fifth part

export function takeNewer(key, state, { userId, childId }) {
  void queryClient.cancelQueries({ queryKey: key }); // a reading that's on its way is older than this
  queryClient.setQueryData(key, state);
  void queryClient.invalidateQueries({
    queryKey: parentKeys.child(userId, childId),
    predicate: ({ queryKey }) => LISTS.includes(queryKey[4]),
  });
}
