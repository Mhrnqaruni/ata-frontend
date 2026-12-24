// The parent's own word on one question (Phase 1.71's follow-up, D43): "Count it as right" where marks were lost, and
// afterwards what the parent said, with "Take it back". A test and homework have the same.
// Area: family

import PersonOutlineRounded from '@mui/icons-material/PersonOutlineRounded';
import { Message, Quiet } from '../ui/parts';

export const COUNTED = 'You counted this as right.';

/**
 * `said` is what the parent said, '' before; `onCount` is missing where nothing was lost. `busy`, `sending` and `problem`
 * are useWord()'s. The question's other links are the children; they go once she has said something.
 */
export default function YourWord({ said = '', onCount, onTakeBack, busy, sending, problem, children }) {
  // One button in one place, so that the focus stays on it.
  const [words, onClick, name] = said
    ? ['Take it back', onTakeBack, 'take-back']
    : ['Count it as right', onCount, 'count-right'];
  return (
    <>
      {said ? (
        <p className="pa-you">
          <PersonOutlineRounded aria-hidden />
          <span>{said}</span>
        </p>
      ) : null}
      <div className="rs-row-links">
        {onClick ? (
          <Quiet busy={busy} onClick={onClick} data-mst={name}>
            {sending ? 'One moment…' : words}
          </Quiet>
        ) : null}
        {said ? null : children}
      </div>
      {problem ? <Message>{problem}</Message> : null}
    </>
  );
}
