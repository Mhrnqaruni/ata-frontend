// The Assistant's one line about which space its answers use (design §3.12): its answers draw on the current space's
// classes and results, and an opened chat may have been made in the other space.
// Area: organizations

import { useSpace } from './SpaceProvider';
import { NOTES, SPACES } from './words';
import './spaces.css';

/** A small centred note at the top of a chat's thread. A teacher with only Personal has nothing to explain. */
export default function AssistantNote() {
  const shell = useSpace();
  if (!shell?.organization) return null;
  const name = shell.space.id ? shell.space.name : SPACES.personal;
  return (
    <p className="mst-assistant-note" data-mst="assistant-note">
      {NOTES.assistant(name)}
    </p>
  );
}
