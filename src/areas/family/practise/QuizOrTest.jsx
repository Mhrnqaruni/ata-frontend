// "Practise with Kai" (follow-up, design C6): a quiz or a test. One page for both, so that what's typed, chosen and added
// stays while she looks at the one and the other; each half has its own address.
// Area: family

import { Link, useLocation } from 'react-router-dom';
import { familyPath } from '../familyPaths';
import { partsOf } from '../library/libraryRules';
import { counted, onTheWay } from '../photo/addRules';
import { TEST } from '../test/testName';
import { InnerPage } from '../ui/Frame';
import { isolated } from '../ui/inSentence';
import { Title } from '../ui/parts';
import { MOST, TEST_FULL, testChoices, testNow, tooMany } from './choiceRules';
import { TEST_KEY } from './practiseKinds';
import QuizHalf from './QuizHalf';
import TestHalf, { TestFoot } from './TestHalf';
import useCard from './useCard';
import useMakingAt from './useMakingAt';
import './practise.css';

const HALVES = [
  { key: '', mst: 'practise-quiz', name: 'A quiz', small: 'a few questions' },
  { key: TEST_KEY, mst: 'practise-test', name: TEST.name, small: TEST.small },
];

/** `half` is the last part of the address: '' for the quiz, or TEST_KEY. */
export default function QuizOrTest({ child, half }) {
  const { state } = useLocation();
  const making = useMakingAt();
  const card = useCard(child);
  const { text, quiz, test, change } = card;
  const choices = testNow(test, text, child, partsOf(card.chapters, counted(card.rows).length > 0));
  const sending = onTheWay(card.rows);
  const onTest = half === TEST_KEY;
  return (
    <InnerPage foot={onTest ? <TestFoot {...making.at('test')} sending={sending} /> : null}>
      <Title tab="Practise">
        Practise with <span className="pa-any">{isolated(child.displayName)}</span>
      </Title>
      <nav className="pa-either" aria-label={TEST.either}>
        {HALVES.map(({ key, mst, name, small }) => (
          <Link
            key={mst}
            to={familyPath(child.id, 'practise', key)}
            replace
            state={state}
            aria-current={key === half ? 'page' : undefined}
            data-mst={mst}
          >
            <b>{name}</b>
            <span className="pa-small">{small}</span>
          </Link>
        ))}
      </nav>
      {onTest ? (
        <TestHalf
          child={child}
          card={card}
          choices={choices}
          full={tooMany(test, text, MOST, TEST_FULL)}
          onChoose={(part) => change({ test: { ...test, ...part } })}
          busy={making.busy || sending}
          gone={making.gone}
          onMake={() => making.start('test', { kind: 'test', ...testChoices(choices) }, card)}
        />
      ) : (
        <QuizHalf
          child={child}
          card={card}
          onChoose={(part) => change({ quiz: { ...quiz, ...part } })}
          making={making}
        />
      )}
    </InnerPage>
  );
}
