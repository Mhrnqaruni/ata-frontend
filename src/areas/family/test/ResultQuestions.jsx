// Every question of a marked test (Phase 1.71's follow-up, C7), each a card (Segments): its marks, what the child wrote, the
// right answer and why, and the parent's own word on it.
// Area: family

import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import ErrorRounded from '@mui/icons-material/ErrorRounded';
import HelpRounded from '@mui/icons-material/HelpRounded';
import RemoveRounded from '@mui/icons-material/RemoveRounded';
import { Fields } from '../result/Segment';
import Segments from '../result/Segments';
import { field } from '../result/segments';
import Explained from '../ui/Explained';
import { isolated } from '../ui/inSentence';
import ResultDecide from './ResultDecide';
import { cardOf, fieldsOf, gotWords, noteOf } from './resultRules';
import { TEST } from './testName';

const SIGNS = {
  right: [CheckCircleRounded, { 'data-right': '' }],
  not: [ErrorRounded, { 'data-not': '' }],
  none: [RemoveRounded, {}],
  unsure: [HelpRounded, { 'data-unsure': '' }],
};

/** A small circle, filled by the part of the marks that was given. */
const Part = ({ share }) => (
  <svg viewBox="0 0 24 24" aria-hidden>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="9" pathLength="100" strokeDasharray={`${Math.round(100 * share)} 100`} />
  </svg>
);

/** A question's marks; `card` is its state (cardOf). */
function Got({ row, card }) {
  const [Icon, colour] = SIGNS[card] ?? [null, { 'data-half': '' }];
  return (
    <span className="pa-mark" {...colour}>
      {Icon ? <Icon aria-hidden /> : <Part share={row.got / row.marks} />}
      {gotWords(row)}
    </span>
  );
}

/** Why it has its marks. */
function Reason({ row: { state, ours, said, why } }) {
  if (state !== 'all') return why ? <Explained text={why} /> : null;
  // Our own answer was wrong and the child's is right: ours would only confuse.
  if (ours) return <p>We had another answer. This is right, too.</p>;
  return why && !said ? <Explained text={why} /> : null;
}

/**
 * `onWord(id, marks, row)` sends the parent's word; `wordOf(id)` is what a question shows of it (useWord), `ownOf(place)` what
 * YourWord gets, and `askAbout` and `onAway` are useAskAbout()'s. Without them a question has its marks and the right answer, and not a word
 * of the child's, nor whether there is one. `closed`: a new try is under way on the screen.
 */
export default function ResultQuestions({ rows, child, closed = false, askAbout, onAway, onWord, wordOf, ownOf }) {
  const name = child.displayName;
  if (closed)
    return (
      <>
        <h2 className="pa-h2 rs-title">Every question</h2>
        <p>
          The right answers are here. They stay closed while {isolated(name)} does the {TEST.word} again.
        </p>
      </>
    );
  const quietly = (row) => ({
    state: cardOf({ ...row, wrote: true }),
    inside: <Fields fields={field('Right answer', row.answer, 'right')} />,
  });
  const fully = (row) => {
    const { id, number, state } = row;
    const decide = (count) => onWord(id, count, document.getElementById(`tr-${id}`));
    const isOpen = state === 'open';
    return {
      state: cardOf(row),
      note: noteOf(row),
      fields: fieldsOf(row, name),
      inside: isOpen ? <ResultDecide row={row} name={name} onDecide={decide} {...wordOf(id)} /> : <Reason row={row} />,
      ask: askAbout(number - 1),
      own: isOpen ? null : ownOf(number - 1),
    };
  };
  return (
    <Segments
      quiet={!onWord}
      onAway={onAway}
      rows={rows.map((row) => {
        const card = onWord ? fully(row) : quietly(row);
        return {
          id: `tr-${row.id}`,
          number: row.number,
          question: row.question,
          mark: <Got row={row} card={card.state} />,
          ...card,
        };
      })}
    />
  );
}
