// "Every question" of a homework, a test or a quiz (follow-up 2, K7): one card for each, under the name of its photo. Where
// there are many, three words choose which ones to look at.
// Area: family

import { useEffect, useState } from 'react';
import Segment from './Segment';
import { bySheet, choicesOf, firstOpen } from './segments';

/**
 * `rows` have the shape of segments.js. `quiet`, on a serious page: no card opens because something in it isn't right, and
 * there's nothing to choose. `onAway(places)` is told which ones aren't shown, as "0,3,4".
 */
export default function Segments({ title = 'Every question', rows, quiet = false, onAway }) {
  const first = quiet ? '' : firstOpen(rows);
  const choices = quiet ? [] : choicesOf(rows);
  // As it was at the press: a question that the parent counts as right doesn't go away under their finger.
  const [chosen, setChosen] = useState({ name: 'all' });
  const isAway = ({ id }) => choices.length > 0 && chosen.ids?.includes(id) === false;
  const away = rows.flatMap((row, place) => (isAway(row) ? [place] : [])).join();
  useEffect(() => {
    onAway?.(away);
  }, [away, onAway]);
  return (
    <>
      <div className="rs-title">
        <h2 className="pa-h2">{title}</h2>
        {choices.length ? (
          <div className="rs-which" role="group" aria-label="Show">
            {choices.map((choice) => (
              <button
                key={choice.name}
                type="button"
                aria-pressed={choice.name === chosen.name}
                onClick={() => setChosen(choice)}
                data-mst={`which-${choice.name}`}
              >
                {choice.words}
              </button>
            ))}
          </div>
        ) : null}
      </div>
      {bySheet(rows).map(({ sheet, rows: its }) => (
        <div key={its[0].id} className="rs-sheet" hidden={its.every(isAway)}>
          {sheet ? <h3>{sheet}</h3> : null}
          <ul className="rs-list">
            {its.map((row) => (
              <Segment
                key={row.id}
                row={row}
                open={row.state === 'some' || row.id === first}
                away={isAway(row)}
                quiet={quiet}
              />
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}
