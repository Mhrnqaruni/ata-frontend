// The help a child has opened on a quiz's question (follow-up 2, K13 and K19): one at a time, so that the answers stay in
// sight over it. Which one is open is the question page's to keep (QuestionView.jsx).
// Area: family

import { useRef } from 'react';
import Explained from '../ui/Explained';
import ListenButton from '../ui/ListenButton';
import { wordsOf } from '../ui/listen';
import { helpName } from './quizRules';
import '../ui/say.css';

/**
 * `helps` are those the question has by now and `opened` how many of them are open: the newest one stands here. `asked` is
 * how often the child pressed for one, and `last` puts "Still stuck?" under it.
 */
export default function Helps({ helps, opened, asked, last, voice, box }) {
  const words = useRef(null);
  return (
    <div className="pa-say" data-listen={voice ? '' : undefined} ref={box}>
      {/* the name first, as in every yellow box: what "Listen" has to say about the voice then comes under it */}
      <h3 className="pa-say-name" aria-live="polite">
        {helpName(opened - 1, helps.length)}
      </h3>
      {/* a button of its own for every press, so that the next help ends this one's voice; what comes by itself doesn't */}
      {voice ? (
        <ListenButton key={asked} words={() => [wordsOf(words.current, true)]} data-mst="quiz-help-listen" />
      ) : null}
      <div ref={words} aria-live="polite">
        <Explained text={helps[opened - 1]} />
        {last ? <p className="quiz-stuck">Still stuck? Press the one you think. Then we show you why.</p> : null}
      </div>
    </div>
  );
}
