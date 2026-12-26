// The parent's own word on a question (Phase 1.71's follow-up, D43), in the last row of its open card: "Count it as right"
// where marks were lost, and afterwards what the parent said, with "Take it back".
// Area: family

import CheckRounded from '@mui/icons-material/CheckRounded';
import UndoRounded from '@mui/icons-material/UndoRounded';
import { Message, Quiet } from '../ui/parts';

/** `said` is what the parent has said, '' before. `busy`, `sending` and `problem` are useWord()'s. */
export default function YourWord({ said, onPress, busy, sending, problem }) {
  // One button in one place, so that the focus stays on it.
  const [words, icon, name] = said
    ? ['Take it back', UndoRounded, 'take-back']
    : ['Count it as right', CheckRounded, 'count-right'];
  return (
    <>
      <div className="rs-own">
        <span>{said || 'Right after all?'}</span>
        <Quiet plain icon={icon} busy={busy} onClick={onPress} data-mst={name}>
          {sending ? 'One moment…' : words}
        </Quiet>
      </div>
      {problem ? <Message>{problem}</Message> : null}
    </>
  );
}
