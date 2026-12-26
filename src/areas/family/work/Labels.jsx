// A parent's own labels on a thing (follow-up, F3, design K23): words with a small tag, without an edge, because they aren't
// pressed. In the rows of a child's work, and under a thing's name.
// Area: family

import SellRounded from '@mui/icons-material/SellRounded';
import './labels.css';

/** `children` stands at the end of the same line. */
export default function Labels({ labels, children }) {
  return (
    <span className="pa-labels">
      {labels.map((label) => (
        <span key={label} className="pa-tag">
          <SellRounded aria-hidden />
          <bdi>{label}</bdi>
        </span>
      ))}
      {children}
    </span>
  );
}
