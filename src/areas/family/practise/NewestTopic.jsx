// The child's newest topic as one press (Phase 1.71, design B7): the page's blue one, until something is typed.
// Area: family

import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../../hooks/useAuth';
import { parentApi, parentKeys } from '../parentApi';
import { Choice, Message } from '../ui/parts';
import { topicHint } from './practiseKinds';
import { aboutNewest } from './wishes';

/**
 * { topic, hard, about, known }: it comes with the child's Home, which Home has asked for already. `about` is wish()'s part
 * for a press on it.
 */
export function useNewestTopic(childId) {
  const userId = useAuth().user?.id;
  const home = useQuery({
    queryKey: parentKeys.home(userId, childId),
    queryFn: ({ signal }) => parentApi.home(childId, { signal }),
  });
  const { topic = '', hard = false } = home.data ?? {};
  return { topic, hard, about: aboutNewest(home.data), known: !home.isPending };
}

/** `made` is a kind of practiseKinds.js, or none for a quiz of `count` questions; `making` is the page's useMakingAt(). */
export default function NewestTopic({ topic, hard, icon, made, count, first = true, making, onMake }) {
  const { busy, problem } = making.at('topic');
  if (!topic) return null;
  return (
    <>
      <Choice
        first={first}
        icon={icon}
        title={<span dir="auto">{topic}</span>}
        hint={topicHint({ hard, made, count, busy })}
        busy={making.busy}
        onClick={onMake}
        data-mst="practise-topic"
      />
      {problem ? <Message>{problem}</Message> : null}
    </>
  );
}
