// The questions of a homework, each a row that opens (Phase 1.71, design B6): the child's answer beside the right one,
// why, what to say, the parent's own word on it (D43) and "Ask about this one". A piece of writing has no marks.
// Area: family

import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import useAskLink from '../ask/useAskLink';
import Explained from '../ui/Explained';
import { directionOf } from '../ui/inSentence';
import Words from '../ui/Words';
import { Mark, Quiet } from '../ui/parts';
import YourWord, { COUNTED } from './YourWord';
import { bySheet, nameOf } from './checkRules';
import { Answers, SayLines } from './pieces';

function Question({ row, child, materialIds, writing, onWord, word }) {
  const { place, number, state, question, wrote, answer, why, say, byParent } = row;
  const askLink = useAskLink(child.id);
  const childs = [`${child.displayName} wrote`, wrote];
  // What stands in the open row: a wrong answer has both on the row itself.
  const pairs = writing
    ? [childs, ['Better', answer]]
    : [
        state === 'right' && wrote && childs,
        (state === 'none' || byParent) && answer && ['Right answer', answer],
      ].filter(Boolean);
  const press = (right) => (event) => onWord(place, right, event.currentTarget.closest('li'));
  return (
    <li>
      <details className="pa-more">
        <summary className="pa-task" data-mst="question">
          <span className="pa-task-top" data-writing={writing ? '' : undefined}>
            <b dir={directionOf(question)}>
              {writing ? null : `${number}. `}
              <Words text={question} />
            </b>
            <span className="pa-task-end">
              {writing ? null : <Mark kind={state} />}
              <ExpandMoreRounded aria-hidden />
            </span>
          </span>
          {!writing && state === 'not' ? <Answers pairs={[childs, ['Right answer', answer]]} /> : null}
        </summary>
        <div className="pa-more-in">
          {pairs.length ? <Answers pairs={pairs} /> : null}
          {state === 'unsure' && !writing ? (
            <p dir="auto">
              {wrote ? (
                <>
                  We read <Words text={wrote} />.{' '}
                </>
              ) : null}
              Please check this one yourself.
            </p>
          ) : null}
          {why && !byParent ? <Explained text={why} /> : null}
          <SayLines lines={byParent ? [] : say} name={child.displayName} />
          <YourWord
            said={byParent ? COUNTED : ''}
            onCount={writing || state === 'right' ? undefined : press(true)}
            onTakeBack={press(false)}
            {...word}
          >
            <Quiet
              {...askLink(writing ? `Help us with this: “${question}”` : `Help us with ${nameOf(row)}.`, materialIds)}
              data-mst="ask-one"
            >
              Ask about this one
            </Quiet>
          </YourWord>
        </div>
      </details>
    </li>
  );
}

/** `onWord(place, right, row)` sends the parent's word; `wordOf(place)` is what a question shows of it (useWord). */
export default function Questions({ rows, child, materialIds, writing = false, onWord, wordOf }) {
  return (
    <>
      <h2 className="pa-h2 rs-h2">{writing ? 'Look at this again' : 'Every question'}</h2>
      {bySheet(rows).map(({ sheet, rows: its }) => (
        <div key={its[0].place} className="rs-sheet">
          {sheet ? <h3>{sheet}</h3> : null}
          <ul className="pa-card" data-list="">
            {its.map((row) => (
              <Question key={row.place} {...{ row, child, materialIds, writing, onWord }} word={wordOf(row.place)} />
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}
