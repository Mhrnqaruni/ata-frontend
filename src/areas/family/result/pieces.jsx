// What the results have in common (Phase 1.71's follow-up, C7 and K6): the small buttons under the head, what the child can
// do and what to practise, the words to say, and the way into the chat.
// Area: family

import { Fragment } from 'react';
import { useLocation } from 'react-router-dom';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import DescriptionRounded from '@mui/icons-material/DescriptionRounded';
import ImageRounded from '@mui/icons-material/ImageRounded';
import AskButton, { Count } from '../chat/AskButton';
import { familyPath } from '../familyPaths';
import Explained from '../ui/Explained';
import Say from '../ui/Say';
import { findSteps } from '../ui/steps';
import Words from '../ui/Words';
import { directionOf, isolated } from '../ui/inSentence';
import { Button, Mark, Quiet } from '../ui/parts';
import { asksFirst, toSay } from './sayRules';
import './result.css';

/**
 * The row under the head: what the parent sent, with `word` as fileWord() says it, and `share`, the button "Share or print".
 * Each only where there is one. `more` are photos that were sent after `photo`: the big page shows them too.
 */
export function Tools({ childId, photo, more, word = 'photos', share }) {
  const { pathname } = useLocation();
  if (!photo && !share) return null;
  return (
    <div className="rs-tools">
      {photo ? (
        <Quiet
          icon={word.startsWith('photo') ? ImageRounded : DescriptionRounded}
          to={familyPath(childId, 'photos', photo)}
          state={{ from: pathname, more }}
          data-mst="look-photo"
        >
          Your {word}
        </Quiet>
      ) : null}
      {share}
    </div>
  );
}

/**
 * The way into the chat about all of it, always at the same place: the white button, or the blue one where it's `alone`. `ask`
 * is askAbout()'s (chat/useAskAbout.jsx), null while nothing can be asked; its number says how many answers are in there.
 */
export const AskAll = ({ kind, alone = false, ask }) =>
  ask ? (
    <AskButton as={Button} second={!alone} ask={ask} data-mst="ask-all">
      Ask about this {kind}
      <Count ask={ask} />
    </AskButton>
  ) : null;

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

/**
 * The yellow box with what the AI wrote for the parent to say, its steps in a list; nothing without words. A question and
 * what to say once the answer has come are two things: read out in one go, the second would give the answer away.
 */
export function SayLines({ lines, name }) {
  if (!lines.length) return null;
  const said = toSay(lines, name);
  const all = said.join('\n');
  return (
    <Say name={name}>
      {findSteps(all) ? (
        <Explained text={all} />
      ) : (
        said.map((line, n) => (
          <Fragment key={line}>
            {n && asksFirst(lines) ? (
              <p className="rs-then" data-unsaid="">
                When {isolated(name)} has answered:
              </p>
            ) : null}
            <p dir={directionOf(line)}>
              <Words text={line} />
            </p>
          </Fragment>
        ))
      )}
    </Say>
  );
}
