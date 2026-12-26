// The questions of a homework (Phase 1.71, design B6), each a card (Segments): the child's answer beside the right one, why,
// what to say, and the parent's own word on it (D43). A piece of writing has no marks.
// Area: family

import Explained from '../ui/Explained';
import Segments from './Segments';
import { fieldsOf } from './checkRules';
import { SayLines } from './pieces';

/** `askAbout` and `onAway` are useAskAbout()'s (chat/), and `ownOf(place)` gives what YourWord gets for a question, or null. */
export default function Questions({ rows, name, writing = false, askAbout, onAway, ownOf }) {
  return (
    <Segments
      title={writing ? 'Look at this again' : undefined}
      onAway={onAway}
      rows={rows.map((row) => {
        const { place, sheet, number, question, state, why, say, byParent } = row;
        return {
          id: `question-${place}`,
          sheet,
          number,
          question,
          state: writing ? '' : state,
          note: state === 'unsure' && !writing ? 'Please check this one yourself.' : '',
          fields: fieldsOf(row, name, writing),
          inside: byParent ? null : (
            <>
              {why ? <Explained text={why} /> : null}
              <SayLines lines={say} name={name} />
            </>
          ),
          ask: askAbout(place),
          own: ownOf(place),
        };
      })}
    />
  );
}
