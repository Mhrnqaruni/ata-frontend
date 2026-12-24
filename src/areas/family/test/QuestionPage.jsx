// One question of a test (Phase 1.71's follow-up, C7), as in the quiz, but nothing says right or wrong. "Next question"
// always goes on; what has no answer is said on the page that hands in, which leads back here to that one question.
// Area: family

import { useMemo, useRef } from 'react';
import VolumeUpRounded from '@mui/icons-material/VolumeUpRounded';
import { readsAloud, tooSoon } from '../quiz/quizRules';
import { InnerPage } from '../ui/Frame';
import { directionOf } from '../ui/inSentence';
import Words from '../ui/Words';
import { Button, Quiet, QuietLinks, Title } from '../ui/parts';
import AnswerField from './AnswerField';
import { signsFor } from './signs';
import { TEST } from './testName';
import { marksWords } from './testWords';
import useListen from './useListen';
import '../quiz/quiz.css';
import './test.css';

export const GO_ON = 'No internet just now. You can go on, your answers are safe.';
const LONG = 60; // letters: from here on the question stands in smaller ones, as in the quiz

export default function QuestionPage({ activity, questions, attempt, views }) {
  const gap = views.view === 'gap';
  const index = Math.min(gap ? views.at : attempt.index, questions.length - 1);
  const question = questions[index];
  const signs = useMemo(() => signsFor(questions, activity.year), [questions, activity.year]);
  const english = useMemo(() => readsAloud(questions), [questions]);
  const { voice, saying, press } = useListen(english, question.id);
  const asked = question.text.replace(/\$[^$]*\$/g, '00'); // a formula is as wide as two letters
  const moved = useRef(0);
  const goesTo = !gap && index < questions.length - 1 ? 'next' : 'end';

  function goOn() {
    if (tooSoon(moved.current, Date.now())) return; // a double tap doesn't skip a question
    moved.current = Date.now();
    if (gap) views.back();
    else if (goesTo === 'next') attempt.go(index + 1);
    else views.open('hand-in');
  }
  const foot = (
    <footer className="pa-foot">
      <Button onClick={goOn} data-mst="test-next">
        {goesTo === 'next' ? 'Next question' : 'Go on'}
      </Button>
    </footer>
  );
  return (
    <InnerPage backTo={views.own} backWords="Stop for now" offline={GO_ON} foot={foot} childReads>
      <div className="quiz-top">
        <p className="pa-small">
          Question {index + 1} of {questions.length} <span className="ts-dot">·</span>{' '}
          <b>{marksWords(question.marks)}</b>
        </p>
        {voice ? (
          <button
            type="button"
            className="pa-listen"
            aria-pressed={saying >= 0}
            data-mst="test-listen"
            onClick={(event) =>
              press(event.currentTarget.closest('.pa-col').querySelectorAll('h1, .pa-option > [dir]'))
            }
          >
            <VolumeUpRounded aria-hidden />
            <span>{saying >= 0 ? 'Stop' : 'Listen'}</span>
          </button>
        ) : null}
      </div>
      <Title key={question.id} tab={TEST.name} asks={question.text}>
        <span dir={directionOf(question.text)} className={asked.length > LONG ? 'pa-question pa-long' : 'pa-question'}>
          <Words text={question.text} />
        </span>
      </Title>
      <AnswerField
        key={`answer-${question.id}`}
        question={question}
        answer={attempt.answers[question.id]}
        signs={signs}
        saying={saying - 1} // the question itself comes first
        onAnswer={(value) => attempt.answer(question.id, value)}
        onEnter={goOn}
      />
      {!gap && index > 0 ? (
        <QuietLinks>
          <Quiet onClick={() => attempt.go(index - 1)} data-mst="test-back-one">
            Go back one question
          </Quiet>
        </QuietLinks>
      ) : null}
    </InnerPage>
  );
}
