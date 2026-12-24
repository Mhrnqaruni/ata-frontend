// One question of a quiz (Phase 1.71, design B7): press an answer, then "Check answer", and nothing moves: the answers say
// which was the child's and which is right, the words to read out take the help's place, and the same button goes on.
// Area: family

import { useEffect, useRef, useState } from 'react';
import VolumeUpRounded from '@mui/icons-material/VolumeUpRounded';
import { isolated } from '../ask/talkRules';
import { theirs } from '../familyWords';
import { biggerWriting } from '../helps';
import Explained from '../ui/Explained';
import { wordStyle } from '../ui/bigger';
import { InnerPage } from '../ui/Frame';
import { directionOf } from '../ui/inSentence';
import intoSight from '../ui/intoSight';
import { offerVoice, quiet, readOut, wordsOf } from '../ui/listen';
import Say from '../ui/Say';
import Words from '../ui/Words';
import { Button, Mark, Message, Quiet, QuietLinks, Title } from '../ui/parts';
import { useFamily } from '../useFamily';
import { questionView, readsAloud, tooSoon } from './quizRules';
import './quiz.css';

const BUTTONS = { check: 'Check answer', next: 'Next question', result: 'See the result' };

/**
 * `draft` holds { answers, checked, index } and `update(patch)` changes it; `onResult` is the last question's button.
 * `problem` is { words, action?: [label, run] } when something didn't work.
 */
export default function QuestionView({ questions, draft, update, onResult, name, from, busy = false, problem = null }) {
  const view = questionView({ questions, draft, bigger: biggerWriting(useFamily().child) });
  const { question, index } = view;
  const [unanswered, setUnanswered] = useState(''); // the question "Check answer" was pressed on with nothing chosen
  const [helped, setHelped] = useState(''); // the question whose help is showing
  const changed = useRef(0); // when the button last changed what it does
  const started = useRef(false);
  const [voice, setVoice] = useState(false);
  const [saying, setSaying] = useState(-1); // what "Listen" is saying: 0 the question, then the answers
  const english = readsAloud(questions);
  useEffect(() => offerVoice(setVoice, () => english), [english]);
  useEffect(() => {
    if (started.current) window.scrollTo(0, 0); // a new question starts at the top
    started.current = true;
    return () => {
      quiet(); // the next question, and leaving the page
      setSaying(-1);
    };
  }, [question.id]);
  // What a press brings, the words to say or the help, comes into sight: on a small phone it would be under the button.
  const words = useRef(null);
  const bar = useRef(null);
  const brings = useRef(false);
  useEffect(() => {
    if (!brings.current || !words.current) return;
    brings.current = false;
    intoSight(words.current, bar.current);
  });
  function hush() {
    quiet();
    setSaying(-1);
  }
  function listen(event) {
    if (saying >= 0) return hush();
    const parts = event.currentTarget.closest('.pa-col').querySelectorAll('h1, .pa-option > [dir]');
    readOut([...parts].map(wordsOf), setSaying);
  }
  const child = isolated(name);
  const choose = (n) => {
    if (!busy) update({ answers: { ...draft.answers, [question.id]: n }, practising: true });
  };
  function move(to) {
    changed.current = Date.now();
    update({ index: to });
  }
  function help() {
    brings.current = true;
    setHelped(question.id);
  }
  function press() {
    if (busy || tooSoon(changed.current, Date.now())) return;
    hush();
    if (view.button === 'next') return move(index + 1);
    if (view.button === 'result') return onResult();
    if (view.chosen === undefined) return setUnanswered(question.id);
    changed.current = Date.now();
    brings.current = true;
    update({ checked: { ...draft.checked, [question.id]: true }, practising: true });
  }
  const foot = (
    <footer ref={bar} className="pa-foot" style={{ display: 'grid', gap: 10 }}>
      {problem ? (
        <Message>
          {problem.words} {problem.action ? <Quiet onClick={problem.action[1]}>{problem.action[0]}</Quiet> : null}
        </Message>
      ) : null}
      <Button busy={busy} onClick={press} data-mst={`quiz-${view.button}`}>
        {BUTTONS[view.button]}
      </Button>
    </footer>
  );
  return (
    <InnerPage from={from} foot={foot} childReads>
      <div className="quiz-top">
        <p className="pa-small">{view.count}</p>
        {voice ? (
          <button
            type="button"
            className="pa-listen"
            aria-pressed={saying >= 0}
            data-mst="quiz-listen"
            onClick={listen}
          >
            <VolumeUpRounded aria-hidden />
            <span>{saying >= 0 ? 'Stop' : 'Listen'}</span>
          </button>
        ) : null}
      </div>
      <Title key={question.id} tab="Quiz" asks={question.text}>
        <span
          dir={directionOf(question.text)}
          className={question.text.replace(/\$[^$]*\$/g, '00').length > 60 ? 'pa-question pa-long' : 'pa-question'}
        >
          <Words text={question.text} />
        </span>
      </Title>
      <p className={view.checked ? 'pa-line' : 'pa-lead pa-line'} role="status">
        {view.checked ? (
          <Mark kind={view.right ? 'right' : 'not'} />
        ) : unanswered === question.id && view.chosen === undefined ? (
          <b>Press an answer first.</b>
        ) : (
          `Press ${theirs(child)} answer. You can still change it.`
        )}
      </p>
      <div className="pa-options" data-one={view.oneColumn ? '' : undefined} style={wordStyle(...question.options)}>
        {view.options.map((option, n) =>
          view.checked ? (
            <div
              key={n}
              className="pa-option"
              data-right={option.state === 'right' ? '' : undefined}
              data-not={option.state === 'not' ? '' : undefined}
              data-rest={option.state === 'rest' ? '' : undefined}
              data-saying={saying === n + 1 ? '' : undefined}
            >
              <span dir={directionOf(option.text)}>
                <Words text={option.text} />
              </span>
              {option.label ? (
                <span className="pa-small">
                  {option.label === 'right' ? 'Right answer' : `${theirs(child)} answer`}
                </span>
              ) : null}
            </div>
          ) : (
            <button
              key={n}
              type="button"
              className="pa-option"
              aria-pressed={option.pressed}
              data-saying={saying === n + 1 ? '' : undefined}
              data-mst="quiz-option"
              onClick={() => choose(n)}
            >
              <span dir={directionOf(option.text)}>
                <Words text={option.text} />
              </span>
            </button>
          )
        )}
      </div>
      {view.say || (view.hint && helped === question.id) ? (
        <div ref={words}>
          <Say key={`${question.id}-${view.checked}`} name={name}>
            <Explained text={view.say || view.hint} />
          </Say>
        </div>
      ) : null}
      <QuietLinks>
        {view.hint && helped !== question.id ? (
          <Quiet onClick={help} data-mst="quiz-help">
            Help with this one
          </Quiet>
        ) : null}
        {view.back ? (
          <Quiet onClick={() => !busy && move(index - 1)} data-mst="quiz-back-one">
            Go back one question
          </Quiet>
        ) : null}
      </QuietLinks>
      {index === 0 ? <p className="pa-small pa-made-by">A computer (AI) made this. It can make mistakes.</p> : null}
    </InnerPage>
  );
}
