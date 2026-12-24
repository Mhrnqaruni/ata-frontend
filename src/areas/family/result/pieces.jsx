// What the results of a test and of homework have in common (Phase 1.71's follow-up, C7): what the child can do and what
// to practise, the words to say, and what the child wrote beside the right answer.
// Area: family

import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import Explained from '../ui/Explained';
import Say from '../ui/Say';
import { findSteps } from '../ui/steps';
import Words from '../ui/Words';
import { curly, directionOf } from '../ui/inSentence';
import { Mark } from '../ui/parts';
import './result.css';

/** "Kai can do this" or "Practise this more", each with its topic and one sentence. A piece of writing has other words. */
export function Cards({ cards, name, writing = false }) {
  if (!cards.length) return null;
  return (
    <section className="pa-card rs-cards">
      {cards.map(({ kind, topic, text }) => (
        <p key={kind}>
          {kind === 'can' && writing ? (
            <span className="pa-mark" data-right="">
              <CheckCircleRounded aria-hidden />
              This is good
            </span>
          ) : (
            <Mark kind={kind} name={name} />
          )}
          <br />
          <span dir={directionOf(topic + text)}>
            {topic ? (
              <b>
                <Words text={topic} />.{' '}
              </b>
            ) : null}
            <Words text={text} />
          </span>
        </p>
      ))}
    </section>
  );
}

/** The yellow box with what the AI wrote for the parent to say, its steps in a list; nothing without words. */
export function SayLines({ lines, name }) {
  if (!lines.length) return null;
  const said = curly(lines.join('\n'));
  return (
    <Say name={name}>
      {findSteps(said) ? (
        <Explained text={said} />
      ) : (
        lines.map((line) => (
          <p key={line} dir={directionOf(line)}>
            <Words text={curly(line)} />
          </p>
        ))
      )}
    </Say>
  );
}

const LONG = 40; // letters: longer answers stand one under the other, not side by side

/** Answers with a small word over each: `pairs` = [['Kai wrote', '7'], ['Right answer', '7 cm']]. */
export const Answers = ({ pairs }) => (
  <span className="pa-task-two" data-stack={pairs.some(([, text]) => text.length > LONG) ? '' : undefined}>
    {pairs.map(([label, text]) => (
      <span key={label}>
        <span className="pa-small">{label}</span>
        <span dir={directionOf(text)}>
          <Words text={text} />
        </span>
      </span>
    ))}
  </span>
);
