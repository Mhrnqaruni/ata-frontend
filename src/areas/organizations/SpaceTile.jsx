// The small tile that stands for a space (design §2): the organisation's initials on an accent tint, the apartment
// icon when its name has none, or the person icon in an outlined tile for Personal. 24 px, or 48 px on the invite page.
// Area: organizations

import ApartmentRounded from '@mui/icons-material/ApartmentRounded';
import PersonOutlineRounded from '@mui/icons-material/PersonOutlineRounded';
import { initialsOf } from './monogram';
import './spaces.css';

/** `organization` false is Personal. The tile is decoration: the name beside it is what a screen reader says. */
export default function SpaceTile({ organization = true, name = '', size = 24 }) {
  const initials = organization ? initialsOf(name) : '';
  return (
    <span aria-hidden="true" className="mst-space-tile" data-kind={organization ? 'org' : 'personal'} data-size={size}>
      {!organization ? <PersonOutlineRounded /> : initials || <ApartmentRounded />}
    </span>
  );
}
