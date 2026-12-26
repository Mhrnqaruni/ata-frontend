// The parent decides about one answer that we aren't sure of (Phase 1.71's follow-up, C7): what the child wrote, the right
// answer, and the marks to give. It stands on top of the result, and in the question's own card.
// Area: family

import { Fields } from '../result/Segment';
import { field } from '../result/segments';
import { directionOf, isolated } from '../ui/inSentence';
import Words from '../ui/Words';
import { Button, Message, Quiet } from '../ui/parts';

/** Why we aren't sure, as far as we know it: the writing, or our own answer. */
const Reason = ({ row }) => {
  if (row.unread)
    return (
      <p>
        {row.wrote ? 'We can’t read it well. Please look at the paper.' : 'We can’t read it. Please look at the paper.'}
      </p>
    );
  return row.ours ? <p>Our own answer may be wrong here.</p> : null;
};

const verb = (row) => (row.unread ? 'maybe wrote' : row.picked ? 'picked' : 'wrote');

/** `onDecide(marks)` gives a number, or 'out' for "I can't tell"; `busy`, `sending` and `problem` are useWord()'s. */
export default function ResultDecide({ row, name, onDecide, busy, problem }) {
  const { marks, points, wrote, answer, ours } = row;
  return (
    <>
      <Fields
        fields={[
          ...field(`${isolated(name)} ${verb(row)}`, wrote),
          ...(ours ? field('Our answer', answer) : field('Right answer', answer, 'right')),
        ]}
      />
      <Reason row={row} />
      {marks === 1 ? (
        <div className="tr-two">
          <Button second busy={busy} onClick={() => onDecide(1)} data-mst="decide-right">
            It’s right
          </Button>
          <Button second busy={busy} onClick={() => onDecide(0)} data-mst="decide-not">
            It’s not right
          </Button>
        </div>
      ) : (
        <fieldset className="tr-marks">
          <legend>How many marks?</legend>
          <div>
            {Array.from({ length: marks + 1 }, (_, count) => (
              <button
                key={count}
                type="button"
                aria-disabled={busy || undefined}
                onClick={busy ? undefined : () => onDecide(count)}
                data-mst="decide-marks"
              >
                {count}
              </button>
            ))}
          </div>
          {points.short ? (
            <p className="pa-small" dir={directionOf(points.short)}>
              <Words text={points.short} />
            </p>
          ) : null}
          {points.points.length ? (
            <div className="pa-small">
              <p>One mark for each of these:</p>
              <ul>
                {points.points.map((point) => (
                  <li key={point} dir={directionOf(point)}>
                    <Words text={point} />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </fieldset>
      )}
      <div className="pa-links">
        <Quiet busy={busy} onClick={() => onDecide('out')} data-mst="decide-out">
          I can’t tell
        </Quiet>
      </div>
      {problem ? <Message>{problem}</Message> : null}
    </>
  );
}
