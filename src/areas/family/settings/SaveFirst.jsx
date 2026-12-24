// "Save what you changed?" (follow-up, design C11): asked before a settings page with something unsaved is left.
// Area: family

import { Window } from '../ui/Ask';
import { Button, Message } from '../ui/parts';

/** `leaving`: useSaveFirst(). Closing it, also with the phone's Back, stays on the page. */
export default function SaveFirst({ leaving }) {
  const { asking, busy, problem, saveAndLeave, stay, drop } = leaving;
  return (
    <Window open={asking} title="Save what you changed?" onClose={busy ? undefined : stay}>
      {problem ? <Message>{problem}</Message> : null}
      <Button autoFocus busy={busy} onClick={saveAndLeave} data-mst="save-changed">
        Save
      </Button>
      <Button second onClick={drop} data-mst="dont-save">
        Don’t save
      </Button>
    </Window>
  );
}
