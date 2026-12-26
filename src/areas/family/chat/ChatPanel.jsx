// The chat beside a thing (follow-up 2, K9 to K16, K24). From 900 px on it stands beside the page, and made bigger it lies over
// three quarters of the window; a narrower window has it like that from the start, and a phone as a whole page.
// Area: family

import { useRef, useState } from 'react';
import { useMediaQuery } from '@mui/material';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import CloseFullscreenRounded from '@mui/icons-material/CloseFullscreenRounded';
import CloseRounded from '@mui/icons-material/CloseRounded';
import OpenInFullRounded from '@mui/icons-material/OpenInFullRounded';
import WriteBar from '../ask/WriteBar';
import { EXPLAIN_THIS } from '../ask/talkRules';
import useField from '../ask/useField';
import { isolated } from '../ui/inSentence';
import { topicOf } from '../work/workWords';
import Talk from './Talk';
import { goToNow } from './pagePlace';
import { askWords } from './thingWords';
import usePanel from './usePanel';
import './chat.css';

/** A button that's only a picture says its words when the mouse rests on it. */
const Picture = ({ icon: Icon, words, ...rest }) => (
  <button type="button" title={words} aria-label={words} {...rest}>
    <Icon aria-hidden />
  </button>
);

// Of its own, so that a letter draws only the field anew.
const Field = ({ childId, talk }) => <WriteBar {...useField(childId, talk)} />;

/**
 * `about` is what useAskAbout() was given, `talk` is useTalk()'s, and `onAsk(text, place)` asks about a question, or without a
 * place about all of it; `onType` sends what she typed. `at` is the message it opens at, '' for the newest. `isLeaving` and
 * `opener` as in usePanel.
 */
export default function ChatPanel({ about, talk, at, onAsk, onType, isLeaving, opener, onClose }) {
  const { child, kind, title } = about;
  const box = useRef(null);
  const isWide = useMediaQuery('(min-width: 900px)', { noSsr: true });
  const [isBig, setIsBig] = useState(false);
  const covers = isBig || !isWide;
  usePanel({ box, isWide, covers, isLeaving, opener, onClose });
  const leaving = isLeaving ? '' : undefined;
  // "Next: question 3(b)" is the press on "Ask about this one" there, so the page beside it goes along.
  function onNext(place) {
    onAsk(EXPLAIN_THIS, place);
    if (!covers) requestAnimationFrame(() => (opener.current = goToNow(box.current.parentElement) ?? opener.current));
  }
  return (
    <>
      {covers ? <div className="pa-chat-dim" data-leaving={leaving} onClick={onClose} aria-hidden /> : null}
      <aside
        ref={box}
        className="pa-chat"
        data-big={isBig ? '' : undefined}
        data-leaving={leaving}
        role="dialog"
        aria-modal={covers}
        aria-labelledby="pa-chat-title"
      >
        <header className="pa-chat-head">
          <Picture
            icon={ArrowBackRounded}
            words={`Back to the ${kind}`}
            className="pa-chat-back"
            onClick={onClose}
            data-mst="chat-back"
          />
          <div>
            <h2 id="pa-chat-title" tabIndex={-1}>
              {askWords(kind)}
            </h2>
            <p dir="auto">{[isolated(child.displayName), topicOf(title)].filter(Boolean).join(' · ')}</p>
          </div>
          <Picture
            icon={isBig ? CloseFullscreenRounded : OpenInFullRounded}
            words={isBig ? 'Make it smaller' : 'Make it bigger'}
            className="pa-chat-size"
            onClick={() => setIsBig((big) => !big)}
            data-mst="chat-size"
          />
          <Picture
            icon={CloseRounded}
            words="Close"
            className="pa-chat-close"
            onClick={onClose}
            data-mst="chat-close"
          />
        </header>
        <Talk {...{ about, talk, at, onAsk, onNext }} />
        <Field childId={child.id} talk={{ ...talk, ask: onType }} />
      </aside>
    </>
  );
}
