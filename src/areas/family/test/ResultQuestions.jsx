// Every question of a marked test, each a row that opens (Phase 1.71's follow-up, C7): its marks, what the child wrote,
// the right answer and why, and the parent's own word on it.
// Area: family

import { useState } from 'react';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import ErrorRounded from '@mui/icons-material/ErrorRounded';
import ExpandMoreRounded from '@mui/icons-material/ExpandMoreRounded';
import HelpRounded from '@mui/icons-material/HelpRounded';
import RemoveRounded from '@mui/icons-material/RemoveRounded';
import useAskLink from '../ask/useAskLink';
import YourWord from '../result/YourWord';
import { Answers } from '../result/pieces';
import Explained from '../ui/Explained';
import { directionOf, isolated } from '../ui/inSentence';
import Words from '../ui/Words';
import { Quiet, Rows } from '../ui/parts';
import ResultDecide from './ResultDecide';
import { askWords, gotWords } from './resultRules';
import { TEST } from './testName';

const SIGNS = {
  all: [CheckCircleRounded, { 'data-right': '' }],
  none: [ErrorRounded, { 'data-not': '' }],
  open: [HelpRounded, { 'data-unsure': '' }],
  out: [RemoveRounded, {}],
};

/** A small circle, filled by the part of the marks that was given. */
const Part = ({ share }) => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="9" pathLength="100" strokeDasharray={`${Math.round(100 * share)} 100`} />
  </svg>
);

function Got({ row }) {
  const [Icon, colour] = SIGNS[row.state] ?? [null, { 'data-half': '' }];
  return (
    <span className="pa-mark" {...colour}>
      {Icon ? <Icon aria-hidden /> : <Part share={row.got / row.marks} />}
      {gotWords(row)}
    </span>
  );
}

function Inside({ row, child, onWord, word }) {
  const askLink = useAskLink(child.id);
  const name = child.displayName;
  const { id, state, wrote, answer, ours, unread, why } = row;
  if (!onWord) return <Answers pairs={[['Right answer', answer]]} />;
  const press = (marks) => (event) => onWord(id, marks, event.currentTarget.closest('li'));
  if (state === 'open')
    return (
      <ResultDecide
        row={row}
        name={name}
        onDecide={(marks) => onWord(id, marks, document.getElementById(`tr-${id}`))}
        {...word}
      />
    );
  // Our own answer was wrong and the child's is right: ours would only confuse.
  const oursToo = ours && state === 'all';
  const pairs = [
    wrote && [`${name} ${row.picked ? 'picked' : 'wrote'}`, wrote],
    answer && !oursToo && (state !== 'all' || !wrote || row.said) && ['Right answer', answer],
  ].filter(Boolean);
  return (
    <>
      {!wrote ? <p>{unread ? 'We couldn’t read it.' : 'No answer.'}</p> : null}
      {pairs.length ? <Answers pairs={pairs} /> : null}
      {oursToo ? <p>We had another answer. This is right, too.</p> : null}
      {why && !oursToo && !(row.said && state === 'all') ? <Explained text={why} /> : null}
      <YourWord
        said={row.said}
        onCount={state === 'all' ? undefined : press(row.marks)}
        onTakeBack={press(null)}
        {...word}
      >
        <Quiet {...askLink(askWords(row, name))} data-mst="ask-one">
          Ask about this one
        </Quiet>
      </YourWord>
    </>
  );
}

function Question({ row, ...rest }) {
  // What it was when the page opened: a row that the parent is working in doesn't close under their finger.
  const [open] = useState(row.state === 'some');
  return (
    <li id={`tr-${row.id}`}>
      <details className="pa-more" open={open}>
        <summary className="pa-task" data-mst="question">
          <span className="pa-task-top">
            <b dir={directionOf(row.question)}>
              {row.number}. <Words text={row.question} />
            </b>
            <span className="pa-task-end">
              <Got row={row} />
              <ExpandMoreRounded aria-hidden />
            </span>
          </span>
        </summary>
        <div className="pa-more-in">
          <Inside row={row} {...rest} />
        </div>
      </details>
    </li>
  );
}

/**
 * `onWord(id, marks, row)` sends the parent's word; `wordOf(id)` is what a question shows of it (useWord). Without them a
 * row has its marks and the right answer, and not a word of the child's. `closed`: a new try is under way on the screen.
 */
export default function ResultQuestions({ rows, child, closed = false, onWord, wordOf }) {
  return (
    <>
      <h2 className="pa-h2 rs-h2">Every question</h2>
      {closed ? (
        <p>
          The right answers are here. They stay closed while {isolated(child.displayName)} does the {TEST.word} again.
        </p>
      ) : (
        <Rows>
          {rows.map((row) => (
            <Question key={row.id} row={row} child={child} onWord={onWord} word={wordOf?.(row.id)} />
          ))}
        </Rows>
      )}
    </>
  );
}
