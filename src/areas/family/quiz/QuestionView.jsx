// One question of a quiz (Phase 1.71, design B7): press an answer, then "Check answer", and nothing moves: the answers say
// which was the child's and which is right, the words to read out take the help's place, and the same button goes on.
// Area: family

import { useEffect, useRef, useState } from 'react';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import LightbulbRounded from '@mui/icons-material/LightbulbRounded';
import { isolated } from '../ask/talkRules';
import { theirs } from '../familyWords';
import { biggerWriting } from '../helps';
import Explained from '../ui/Explained';
import { wordStyle } from '../ui/bigger';
import { InnerPage } from '../ui/Frame';
import { directionOf } from '../ui/inSentence';
import intoSight from '../ui/intoSight';
import { questionWords, quiet } from '../ui/listen';
import ListenButton from '../ui/ListenButton';
import Say from '../ui/Say';
import Words from '../ui/Words';
import { Button, Mark, Message, Quiet, Title } from '../ui/parts';
import { useFamily } from '../useFamily';
import Helps from './Helps';
import { helpState, questionView, readsAloud, tooSoon } from './quizRules';
import './quiz.css';

const BUTTONS = { check: 'Check answer', next: 'Next question', result: 'See the result' };
const Wait = (props) => <span className="pa-listen-ring" {...props} />; // in the light bulb's place (listen.css)

// Two things as one for intoSight(): from the first one's top to the second one's foot.
const fromTo = (first, last) => ({
  getBoundingClientRect: () => ({
    top: first.getBoundingClientRect().top,
    bottom: last.getBoundingClientRect().bottom,
  }),
});

/**
 * `draft` holds { answers, checked, index } and `update(patch)` changes it; `onResult` is the last question's button.
 * `problem` is { words, action?: [label, run] } when something didn't work, and `coming` says that helps 2 and 3 are still
 * being made.
 */
export default function QuestionView({
  questions,
  draft,
  update,
  onResult,
  name,
  from,
  busy = false,
  problem = null,
  coming = false,
}) {
  const view = questionView({ questions, draft, bigger: biggerWriting(useFamily().child) });
  const { question, index } = view;
  const [unanswered, setUnanswered] = useState(''); // the question "Check answer" was pressed on with nothing chosen
  const [opened, setOpened] = useState({}); // how many helps were asked for, by question; the newest stays open
  const openedAt = useRef(0); // when the last one was opened
  const changed = useRef(0); // when the button last changed what it does
  const started = useRef(false);
  const [saying, setSaying] = useState(-1); // what "Listen" is saying: 0 the question, then the answers
  const english = readsAloud(questions);
  useEffect(() => {
    if (started.current) window.scrollTo(0, 0); // a new question starts at the top
    started.current = true;
  }, [question.id]);
  // What a press brings, the words to say or a help, comes into sight: on a small phone it would be under the button.
  const words = useRef(null); // the box with the words to say, or with the help
  const acts = useRef(null); // the row under it
  const bar = useRef(null);
  const brings = useRef(false);
  useEffect(() => {
    if (!brings.current || !words.current) return;
    brings.current = false;
    // A help comes with the row under it, where the next one is asked for.
    const row = view.checked ? null : acts.current;
    intoSight(row ? fromTo(words.current, row) : words.current, bar.current);
  });
  const asked = opened[question.id] || 0;
  const stand = helpState({ count: view.helps.length, asked, coming: coming && !view.checked });
  // A help that was waited for comes by itself: a tap meant for "One moment…" doesn't open the one after it.
  const waited = useRef(false);
  useEffect(() => {
    if (waited.current && !stand.waits) openedAt.current = Date.now();
    waited.current = stand.waits;
  });
  const child = isolated(name);
  const choose = (n) => {
    if (!busy) update({ answers: { ...draft.answers, [question.id]: n }, practising: true });
  };
  function move(to) {
    changed.current = Date.now();
    update({ index: to });
  }
  function help() {
    // The next help's button comes to the same place under a finger: a double tap opens one help, not two.
    if (tooSoon(openedAt.current, Date.now())) return;
    openedAt.current = Date.now();
    // One that's still on its way comes by itself later, and the place on the page stays then.
    brings.current = stand.open < view.helps.length;
    setOpened((all) => ({ ...all, [question.id]: stand.open + 1 }));
  }
  function press() {
    if (busy || tooSoon(changed.current, Date.now())) return;
    quiet(); // "Check answer" ends the voice, too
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
        {english ? (
          <ListenButton key={question.id} words={questionWords} onPart={setSaying} data-mst="quiz-listen" />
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
          'Press an answer. You can still change it.'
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
      {view.say ? (
        <div ref={words}>
          <Say key={question.id} name={name}>
            <Explained text={view.say} />
          </Say>
        </div>
      ) : null}
      {stand.open ? (
        <Helps
          key={`help-${question.id}`}
          helps={view.helps}
          opened={stand.open}
          asked={asked}
          last={stand.last}
          voice={english}
          box={words}
        />
      ) : null}
      {view.back || stand.more ? (
        <div ref={acts} className="quiz-acts">
          {view.back ? (
            <Quiet plain icon={ArrowBackRounded} onClick={() => !busy && move(index - 1)} data-mst="quiz-back-one">
              Question {index}
            </Quiet>
          ) : null}
          {stand.more ? (
            <Quiet
              icon={stand.waits ? Wait : LightbulbRounded}
              busy={stand.waits}
              data-help=""
              onClick={help}
              data-mst="quiz-help"
            >
              {stand.more}
            </Quiet>
          ) : null}
        </div>
      ) : null}
      {index === 0 ? <p className="pa-small pa-made-by">A computer (AI) made this. It can make mistakes.</p> : null}
    </InnerPage>
  );
}
