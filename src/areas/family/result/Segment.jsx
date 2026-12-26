// One question of a result, a card of its own (follow-up 2, K7): its number in a tile, the question, how it went and "Ask
// about this one". Opened, it shows what's inside; where something was lost, both answers stand on the closed card, too.
// Area: family

import { useState } from 'react';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import AskButton, { AskPicture } from '../chat/AskButton';
import { directionOf } from '../ui/inSentence';
import { Mark } from '../ui/parts';
import Words from '../ui/Words';
import YourWord from './YourWord';
import { isLong, isLost } from './segments';
import './segments.css';

/** Answers side by side, or one under the other, each in its colour, with a small word over it. `fields` are field()'s. */
export const Fields = ({ fields, isStacked = isLong(fields) }) =>
  fields.length ? (
    <span className="rs-two" data-stack={isStacked ? '' : undefined}>
      {fields.map(({ label, text, is }) => (
        <span key={label} className="rs-ans" data-is={is}>
          <span className="pa-small">{label}</span>
          <span dir={directionOf(text)}>
            <Words text={text} />
          </span>
        </span>
      ))}
    </span>
  ) : null;

/**
 * The card's last row, always in sight. A right one stays one line while it's closed: there the button is only its picture,
 * beside the state. Neither stands inside <summary>, which is a button itself.
 */
const LastRow = ({ number, isRight, ask, own }) => (
  <>
    {isRight ? <AskPicture number={number} ask={ask} /> : null}
    <div className="rs-last">
      <AskButton ask={ask} data-mst="ask-one">
        Ask about this one
      </AskButton>
      {own ? <YourWord {...own} /> : null}
    </div>
  </>
);

/**
 * `row` is one of segments.js; a page with other words for a state gives its own `mark`. `away`: it isn't among the chosen
 * ones. `quiet`: a serious page's.
 */
export default function Segment({ row, open, away, quiet }) {
  const { id, number, question, state, mark = <Mark kind={state} />, note, fields = [], inside, ask, own } = row;
  // What it was when the page opened: a card that the parent is working in doesn't close under their finger.
  const [opened] = useState(open);
  const onCard = isLost(state);
  return (
    <li id={id} className="rs-q" data-state={state} data-now={ask?.isNow ? '' : undefined} hidden={away}>
      <details open={opened}>
        <summary className="rs-top" data-mst="question">
          {state ? <span className="rs-num">{number}</span> : null}
          <span className="rs-ask" dir={directionOf(question)}>
            <Words text={question} />
          </span>
          <span className="rs-end">
            {state ? mark : null}
            {(onCard || state === 'unsure') && !quiet ? <span className="rs-why">Why?</span> : null}
            <ExpandMoreRounded aria-hidden />
          </span>
          {onCard ? <Fields fields={fields} /> : null}
        </summary>
        <div className="rs-in">
          {note ? <p>{note}</p> : null}
          {onCard ? null : <Fields fields={fields} />}
          {inside}
        </div>
      </details>
      {ask ? <LastRow number={number} isRight={state === 'right'} ask={ask} own={own} /> : null}
    </li>
  );
}
