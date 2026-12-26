// The small page of cards, a story or a mind map (Phase 1.71, design B7): a few words, photos or files, or the newest topic.
// Area: family

import { familyPath } from '../familyPaths';
import { InnerPage } from '../ui/Frame';
import { Title } from '../ui/parts';
import NewestTopic, { useNewestTopic } from './NewestTopic';
import TopicForm from './TopicForm';
import useCard from './useCard';
import useMakingAt from './useMakingAt';

export default function OtherKind({ child, made, icon }) {
  const newest = useNewestTopic(child.id);
  const making = useMakingAt();
  const card = useCard(child);
  return (
    <InnerPage backTo={familyPath(child.id, 'practise')}>
      <Title tab={made.name}>{made.name}</Title>
      <p>{made.small}.</p>
      <TopicForm
        child={child}
        card={card}
        button={made.button}
        {...making.at('words')}
        gone={making.gone}
        onMake={() => making.start('words', { kind: made.kind }, card)}
      />
      <NewestTopic
        topic={newest.topic}
        hard={newest.hard}
        icon={icon}
        made={made}
        making={making}
        onMake={() => making.start('topic', { kind: made.kind, ...newest.about })}
      />
    </InnerPage>
  );
}
