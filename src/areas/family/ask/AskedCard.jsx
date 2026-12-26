// The question that a message is about, inside it (follow-up 2, K15): its number, its words, its photo and both answers, as on
// its card on the page, only smaller. What's long is cut there, and a press shows all of it.
// Area: family

import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { familyPath } from '../familyPaths';
import { Fields } from '../result/Segment';
import { directionOf } from '../ui/inSentence';
import Words from '../ui/Words';
import { cardFields, inShort, isWide } from './cardRules';
import { useSmallPicture } from './useFiles';

// The question's photo, small; a press shows it big, as "Your photos" does.
function Picture({ childId, picture }) {
  const { pathname, search } = useLocation();
  const { url, isLost } = useSmallPicture(childId, picture);
  if (isLost) return null;
  return (
    <Link
      className="pa-about-photo"
      to={familyPath(childId, 'photos', picture.materialId)}
      state={{ from: pathname + search }}
      title="Your photo"
      aria-label="Your photo"
      data-mst="asked-photo"
    >
      {url ? <img src={url} alt="" /> : null}
    </Link>
  );
}

/** `card` is one of cardRules.js, and `name` the child's. */
export default function AskedCard({ childId, name, card }) {
  const [isWhole, setIsWhole] = useState(false);
  const { number, state, question, picture } = card;
  const whole = cardFields(card, name);
  const fields = isWhole ? whole : inShort(whole);
  return (
    <div
      className="pa-about"
      data-state={state}
      data-whole={isWhole ? '' : undefined}
      onClick={() => setIsWhole((now) => !now)}
    >
      <div className="pa-about-top">
        {state ? <span className="rs-num">{number}</span> : null}
        <span className="rs-ask" dir={directionOf(question)}>
          <Words text={question} />
        </span>
        {picture ? <Picture childId={childId} picture={picture} /> : null}
      </div>
      <Fields fields={fields} isStacked={isWide(fields)} />
    </div>
  );
}
