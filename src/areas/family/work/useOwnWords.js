// A parent's own name and labels of one thing (follow-up, F3): as its page has them, and the newer ones once she saved.
// They're only for finding it again: never in an address, on paper or in what the AI gets.
// Area: family

import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../../hooks/useAuth';
import { parentApi, parentKeys } from '../parentApi';
import { takeNewer } from '../result/takeNewer';
import { useFamily } from '../useFamily';
import { topicOf } from './workWords';

/**
 * `thing` is an activity or a talk; its `labels` are null at something serious, which gets none. `ours` is the name that we
 * gave it. Returns { name, labels, all, ours, save }; `all` are her labels on everything, of all her children.
 */
export default function useOwnWords(thing, ours = topicOf(thing?.title)) {
  const userId = useAuth().user?.id;
  const childId = useFamily().child.id;
  const id = thing?.id;
  const name = thing?.ownName ?? '';
  const labels = thing?.labels ?? null;
  const key = parentKeys.words(userId, childId, id);
  const { data } = useQuery({
    queryKey: key,
    queryFn: ({ signal }) => parentApi.words(childId, id, { signal }),
    enabled: labels !== null,
  });
  async function save(words) {
    takeNewer(key, await parentApi.saveWords(childId, id, words), { userId, childId });
  }
  return { ...(data ?? { name, labels, all: [] }), ours, save };
}
