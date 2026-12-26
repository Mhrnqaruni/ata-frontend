// The child's newest topic as one press, under the card "What about?" (Phase 1.71, design B7, and K20 of follow-up 2).
// Area: family

import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../../hooks/useAuth';
import { parentApi, parentKeys } from '../parentApi';
import { Choice, Message, Quiet } from '../ui/parts';
import { topicHint } from './practiseKinds';
import { aboutNewest } from './wishes';

/**
 * { topic, hard, about }: it comes with the child's Home, which Home has asked for already. `about` is wish()'s part for a
 * press on it.
 */
export function useNewestTopic(childId) {
  const userId = useAuth().user?.id;
  const home = useQuery({
    queryKey: parentKeys.home(userId, childId),
    queryFn: ({ signal }) => parentApi.home(childId, { signal }),
  });
  const { topic = '', hard = false } = home.data ?? {};
  return { topic, hard, about: aboutNewest(home.data) };
}

/** `made` is a kind of practiseKinds.js, or none for a quiz; `making` is the page's useMakingAt(). */
export default function NewestTopic({ topic, hard, icon, made, making, onMake }) {
  const { busy, problem } = making.at('topic');
  if (!topic) return null;
  return (
    <>
      <Choice
        icon={icon}
        title={<span dir="auto">{topic}</span>}
        hint={topicHint({ hard, made, busy })}
        busy={making.busy}
        onClick={onMake}
        data-mst="practise-topic"
      />
      {problem ? <Message>{problem}</Message> : null}
    </>
  );
}

/** The same on a test, whose choices she should see first: a press only gives the words to the field (`onPick(topic)`). */
export function TopicToType({ topic, hard, onPick }) {
  if (!topic) return null;
  return (
    <div className="pa-last">
      <span className="pa-small">{hard ? 'Hard last time:' : 'Last time:'}</span>
      <Quiet onClick={() => onPick(topic)} data-mst="practise-topic">
        <span dir="auto">{topic}</span>
      </Quiet>
    </div>
  );
}
