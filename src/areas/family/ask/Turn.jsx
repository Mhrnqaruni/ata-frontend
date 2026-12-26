// One question of hers in a talk, and what has come of it (Phase 1.71, design B4; follow-up 2, K9 to K16): her message with its
// photo, or with the card of the question it's about, and under it the turning ring, the answer, or "Try again".
// Area: family

import { useEffect, useState } from 'react';
import MoreHorizRounded from '@mui/icons-material/MoreHorizRounded';
import Words from '../ui/Words';
import { Quiet, Steps } from '../ui/parts';
import Answer from './Answer';
import AskedCard from './AskedCard';
import TalkPhoto from './TalkPhoto';
import { DID_NOT_WORK, SLOW_AFTER, hasFormula, photoNamed, wordFor } from './talkRules';
import useFiles from './useFiles';
import './ask.css';

/** One honest line with the turning ring; after a while, a second one. `photos` came with the message. */
function Waiting({ childId, photos }) {
  const files = useFiles(childId, photos);
  const [isSlow, setIsSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), SLOW_AFTER * 1000);
    return () => clearTimeout(timer);
  }, []);
  const words = files.length ? `Reading your ${wordFor(files)}…` : 'Thinking about it…';
  return (
    <div className="pa-answer" role="status">
      <Steps steps={[{ words, state: 'now' }]} />
      {isSlow ? <p className="pa-small">This one takes a little longer. We’re still on it.</p> : null}
    </div>
  );
}

// Three small dots at the end of her message. While they can't be pressed they keep their room, so that no line breaks anew.
const Out = ({ onPress }) => (
  <button
    type="button"
    className="pa-out"
    title="Take this question out"
    aria-label="Take this question out"
    disabled={!onPress}
    onClick={onPress}
    data-mst="talk-out"
  >
    <MoreHorizRounded aria-hidden />
  </button>
);

/**
 * `message` is one of messagesOf() (line.js), and `name` the child's. `onOut` takes it out, null while that can't be
 * (useTakeOut.jsx). `children` are the small buttons under its answer; the newest one says who wrote it, too. Without `hasCard`
 * the card that it's about stands in the message before it already, and `hasSteps` as in Answer.jsx. `turnRef` and `replyRef` are
 * for the page's scrolling.
 */
export default function Turn({
  childId,
  name,
  message,
  isNewest,
  hasCard = true,
  hasSteps = true,
  onRetry,
  onOut,
  turnRef,
  replyRef,
  children,
}) {
  const { id, text, photos, state, parts, problem } = message;
  const asked = hasCard ? message.asked : null;
  return (
    <section className="pa-turn" data-turn={id} ref={turnRef}>
      <div className="pa-mine" data-about={asked ? '' : undefined}>
        {photos.length ? <TalkPhoto childId={childId} materialIds={photos} named={photoNamed(text)} /> : null}
        <div className="pa-mine-top">
          <p dir="auto">{hasFormula(text) ? <Words text={text} /> : text}</p>
          <Out onPress={onOut} />
        </div>
        {asked ? <AskedCard childId={childId} name={name} card={asked} /> : null}
      </div>
      <div className="pa-reply" ref={replyRef}>
        {state === 'next' ? <p className="pa-small pa-queue">This one comes next.</p> : null}
        {state === 'waiting' ? <Waiting childId={childId} photos={photos} /> : null}
        {state === 'failed' ? (
          <div className="pa-failed">
            <p>{problem || DID_NOT_WORK}</p>
            <Quiet onClick={() => onRetry(message)} data-mst="talk-retry">
              Try again
            </Quiet>
          </div>
        ) : null}
        {state === 'answer' ? <Answer {...{ name, parts, hasSteps }} /> : null}
      </div>
      {state === 'answer' ? children : null}
      {isNewest && state === 'answer' && !parts.serious ? (
        <p className="pa-small pa-made-by">A computer (AI) wrote this, not a teacher. It can make mistakes.</p>
      ) : null}
    </section>
  );
}
