// A quiz on "Practise" (Phase 1.71 and its follow-up, design B7, C6): one press on the newest topic, or a few words, photos
// or files. How many questions and how hard stand in one line, which opens for whoever wants something else.
// Area: family

import { useState } from 'react';
import KeyboardArrowDownRounded from '@mui/icons-material/KeyboardArrowDownRounded';
import { familyPath } from '../familyPaths';
import { fromBoth, partsOf, yearsOf } from '../library/libraryRules';
import { counted } from '../photo/addRules';
import { theseFiles } from '../photo/fileWords';
import { PickOne, Question } from '../ui/Choices';
import { Row, Rows } from '../ui/parts';
import { choiceLine, countsWith, isEmpty, QUIZ_COUNTS, QUIZ_FULL, QUIZ_MOST, quizNow, tooMany } from './choiceRules';
import HowHard from './HowHard';
import { ICONS } from './icons';
import NewestTopic, { useNewestTopic } from './NewestTopic';
import { KINDS } from './practiseKinds';
import TopicForm from './TopicForm';

/** `card` is the page's useCard(), `onChoose(part)` changes its { count, level }; `making` is the page's useMakingAt(). */
export default function QuizHalf({ child, card, onChoose, making }) {
  const { text, quiz: chosen, rows } = card;
  const { topic, hard, about, known } = useNewestTopic(child.id);
  const [open, setOpen] = useState(false); // the line with the choices
  const used = counted(rows);
  const parts = partsOf(card.chapters, used.length > 0);
  const choices = quizNow(chosen, text, child, parts);
  const aboutTopic = quizNow(chosen, '', child); // what she writes herself isn't about the topic above it
  const empty = isEmpty(card);
  const only = used.length ? `The questions come only from ${theseFiles(used)}.` : '';
  const from = fromBoth(used, card.chapters) || (card.chapters.length ? '' : only);
  const full = tooMany(chosen, text, QUIZ_MOST, QUIZ_FULL);
  return (
    <>
      <NewestTopic
        topic={topic}
        hard={hard}
        icon={ICONS.quiz}
        count={aboutTopic.count}
        first={empty}
        making={making}
        onMake={() => making.start('topic', { kind: 'quiz', ...about, ...aboutTopic })}
      />
      <TopicForm
        child={child}
        card={card}
        button="Make a quiz"
        first={!empty || (known && !topic)}
        {...making.at('words')}
        gone={making.gone}
        onMake={() => making.start('words', { kind: 'quiz', ...choices }, card)}
        under={from ? <p className="pa-small">{from}</p> : null}
      >
        <details className="pa-how" onToggle={(event) => setOpen(event.currentTarget.open)}>
          <summary data-mst="quiz-how">
            <span>{choiceLine(choices)}</span>
            <KeyboardArrowDownRounded aria-hidden />
          </summary>
          <div>
            <Question ask="How many questions?" small={full}>
              <PickOne
                options={countsWith(QUIZ_COUNTS, choices.count)}
                value={choices.count}
                onPick={(count) => onChoose({ count })}
                mst="quiz-count"
              />
            </Question>
            <HowHard
              level={choices.level}
              year={child.gradeLevel}
              years={yearsOf(card.chapters, used.length > 0, child.gradeLevel)}
              onPick={(level) => onChoose({ level })}
              mst="quiz-level"
            />
          </div>
        </details>
        {full && !open ? (
          <p className="pa-small" aria-live="polite">
            {full}
          </p>
        ) : null}
      </TopicForm>
      <h2 className="pa-h2" style={{ marginTop: 12 }}>
        Or make
      </h2>
      <Rows>
        {Object.entries(KINDS).map(([key, { name, small }]) => (
          <Row
            key={key}
            icon={ICONS[key]}
            title={name}
            small={small}
            to={familyPath(child.id, 'practise', key)}
            state={card.toOther}
            data-mst={`practise-${key}`}
          />
        ))}
      </Rows>
    </>
  );
}
