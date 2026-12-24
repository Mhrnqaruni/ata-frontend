// A talk as one page (Phase 1.71, design B4): each question with its photo, the answer under it, the waiting line while
// it's on its way, and under the newest answer "What now?".
// Area: family

import { useEffect, useRef, useState } from 'react';
import { TEST } from '../test/testName';
import Words from '../ui/Words';
import { Button, Message, Steps } from '../ui/parts';
import Answer from './Answer';
import TalkPhoto from './TalkPhoto';
import { SLOW_AFTER, answerParts, hasFormula, inSight, photoNamed, wordFor } from './talkRules';
import useFiles from './useFiles';

const Mine = ({ childId, text, photos = [] }) => (
  <div className="pa-mine" data-photo={photos.length ? '' : undefined}>
    {photos.length ? <TalkPhoto childId={childId} materialIds={photos} named={photoNamed(text)} /> : null}
    <p dir="auto">{hasFormula(text) ? <Words text={text} /> : text}</p>
  </div>
);

/** One honest line with the turning ring; after a while, a second one. `files`: what the AI reads for it. */
export function Waiting({ files }) {
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER * 1000);
    return () => clearTimeout(timer);
  }, []);
  return (
    <div className="pa-answer pa-waiting" role="status">
      <Steps
        steps={[{ words: files?.length ? `Reading your ${wordFor(files)}…` : 'Thinking about it…', state: 'now' }]}
      />
      {slow ? <p className="pa-small">This one takes a little longer. We’re still on it.</p> : null}
    </div>
  );
}

function Failed({ retry, busy, onRetry }) {
  return (
    <div className="pa-card">
      <p>
        <b>That didn’t work.</b> It’s not your fault. Your question is still here.
      </p>
      {retry ? (
        <Button second busy={busy} onClick={onRetry} data-mst="talk-retry">
          Try again
        </Button>
      ) : null}
    </div>
  );
}

// "What now?", once, under the newest answer. When she asked for a test or a quiz, the button for it is the first one and
// blue: the answer says "Press the button below" and explains nothing. The camera opens for "check it".
function WhatNow({ name, check, practise, wants, busy, making, problem, onAgain, onPractise, onTest, onCheck }) {
  const camera = useRef(null);
  return (
    <>
      <h2 className="pa-h2 pa-now">What now?</h2>
      {problem ? <Message>{problem}</Message> : null}
      {wants === 'test' ? (
        <Button onClick={onTest} data-mst="talk-test">
          Make a {TEST.word} about this
        </Button>
      ) : null}
      {wants ? null : (
        <Button second busy={busy === 'again'} onClick={onAgain} data-mst="talk-again">
          Explain it in another way
        </Button>
      )}
      {practise || wants === 'quiz' ? (
        <Button second={wants !== 'quiz'} busy={making} onClick={onPractise} data-mst="talk-practise">
          Practise this with {name}
        </Button>
      ) : null}
      {check ? (
        <>
          <Button second onClick={() => camera.current?.click()} data-mst="talk-check">
            We’re done: check it
          </Button>
          <input
            ref={camera}
            hidden
            type="file"
            multiple
            accept="image/jpeg,image/png,application/pdf"
            onChange={(event) => {
              const files = Array.from(event.target.files || []);
              event.target.value = '';
              if (files.length) onCheck(files);
            }}
          />
        </>
      ) : null}
    </>
  );
}

/**
 * `outgoing` is the question on its way ({ id, text, photos }). `next` gives "What now?" its presses:
 * { name, again(turn), practise(turn, topic, wants), test(turn, topic), check(files), making, problem }. `photo`: the talk has
 * one. `questionRef` is the last question and `answerRef` what stands under it, for the page's scrolling.
 */
export default function TalkView({ childId, turns, outgoing, photo, next, questionRef, answerRef, onRetry, busy }) {
  const sending = outgoing && !turns.some((turn) => turn.id === outgoing.id);
  const shown = inSight(turns, sending ? outgoing : null);
  const last = shown.turns.length - 1;
  const onItsWay = sending ? [...shown.outgoingPhotos, ...outgoing.photos] : [];
  const files = useFiles(childId, onItsWay);
  return (
    <>
      {shown.turns.map((turn, index) => {
        const newest = index === last && !sending;
        const parts = answerParts(turn.activity, { newest, photo });
        const lastQuestion = index === last && !sending;
        return (
          <section key={turn.id} className="pa-turn" ref={lastQuestion ? questionRef : undefined}>
            <Mine childId={childId} text={turn.text} photos={turn.photos} />
            <div className="pa-reply" ref={lastQuestion ? answerRef : undefined}>
              {parts.state === 'waiting' ? <Waiting files={turn.activity.sourceFiles} /> : null}
              {parts.state === 'failed' ? (
                <Failed retry={parts.retry} busy={busy === 'retry'} onRetry={() => onRetry(turn)} />
              ) : null}
              {parts.state === 'answer' ? (
                <Answer text={parts.text} serious={parts.serious} reveal={parts.reveal} />
              ) : null}
            </div>
            {parts.next ? (
              <WhatNow
                name={next.name}
                {...parts.next}
                busy={busy}
                making={next.making}
                problem={next.problem}
                onAgain={() => next.again(turn)}
                onPractise={() => next.practise(turn, parts.next.practise, parts.next.wants)}
                onTest={() => next.test(turn, parts.next.practise)}
                onCheck={next.check}
              />
            ) : null}
            {newest && parts.state === 'answer' && !parts.serious ? (
              <p className="pa-small pa-made-by">A computer (AI) wrote this, not a teacher. It can make mistakes.</p>
            ) : null}
          </section>
        );
      })}
      {sending ? (
        <section className="pa-turn" ref={questionRef}>
          <Mine childId={childId} text={outgoing.text} photos={onItsWay} />
          <div className="pa-reply" ref={answerRef}>
            <Waiting files={files} />
          </div>
        </section>
      ) : null}
    </>
  );
}
