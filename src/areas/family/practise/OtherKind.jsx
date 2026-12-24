// The small page of cards, a story or a mind map (Phase 1.71, design B7): the newest topic, a few words, photos or files.
// Area: family

import { familyPath } from '../familyPaths';
import { InnerPage } from '../ui/Frame';
import { Title } from '../ui/parts';
import { isEmpty } from './choiceRules';
import NewestTopic, { useNewestTopic } from './NewestTopic';
import TopicForm from './TopicForm';
import useCard from './useCard';
import useMakingAt from './useMakingAt';

export default function OtherKind({ child, made, icon }) {
  const newest = useNewestTopic(child.id);
  const making = useMakingAt();
  const card = useCard(child);
  const empty = isEmpty(card);
  return (
    <InnerPage backTo={familyPath(child.id, 'practise')}>
      <Title tab={made.name}>{made.name}</Title>
      <p>{made.small}.</p>
      <NewestTopic
        topic={newest.topic}
        hard={newest.hard}
        icon={icon}
        made={made}
        first={empty}
        making={making}
        onMake={() => making.start('topic', { kind: made.kind, ...newest.about })}
      />
      <TopicForm
        child={child}
        card={card}
        button={made.button}
        first={!empty}
        {...making.at('words')}
        gone={making.gone}
        onMake={() => making.start('words', { kind: made.kind }, card)}
      />
    </InnerPage>
  );
}
