// A book as we draw it (design C12): a cover with its spine and the subject's sign, never the publisher's picture.
// Area: family

import BiotechRounded from '@mui/icons-material/BiotechRounded';
import BoltRounded from '@mui/icons-material/BoltRounded';
import CalculateRounded from '@mui/icons-material/CalculateRounded';
import MenuBookRounded from '@mui/icons-material/MenuBookRounded';
import ScienceRounded from '@mui/icons-material/ScienceRounded';

const SIGNS = {
  Biology: BiotechRounded,
  Chemistry: ScienceRounded,
  Maths: CalculateRounded,
  Physics: BoltRounded,
  Science: ScienceRounded,
};

/** `big` at the head of a book's chapters. A screen reader skips it: the title stands beside it. */
export default function Cover({ subject, big = false }) {
  const Sign = SIGNS[subject] ?? MenuBookRounded;
  return (
    <span className="pa-book" data-big={big ? '' : undefined} aria-hidden>
      <Sign />
    </span>
  );
}
