// The school's monogram as a small badge on the account avatar's lower-right corner (Phase 1.61, SOT-5, design §3.5): the
// cue that isn't colour, the same on the account button, the collapsed rail and the phone's top bar.
// Area: organizations

import ApartmentRounded from '@mui/icons-material/ApartmentRounded';
import { initialsOf } from './monogram';
import './spaces.css';

/** The badge is decoration: the account button's label already names the school. */
export default function SpaceBadge({ name }) {
  return (
    <span aria-hidden="true" className="mst-space-badge" data-mst="space-badge">
      {initialsOf(name) || <ApartmentRounded />}
    </span>
  );
}
