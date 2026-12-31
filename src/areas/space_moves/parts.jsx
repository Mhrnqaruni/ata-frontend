// The small parts that the pages of the window share (Phase 1.58; design.md sections 3.2 and 6): the four numbers, the warm box
// with its points, a text button in a line, a link that leaves the window, and facts and numbers that never break in the middle.
// Area: space_moves

import { Fragment } from 'react';
import { Button, Link } from '@mui/material';
import GradingOutlined from '@mui/icons-material/GradingOutlined';
import PeopleAltOutlined from '@mui/icons-material/PeopleAltOutlined';
import QuizOutlined from '@mui/icons-material/QuizOutlined';
import SchoolOutlined from '@mui/icons-material/SchoolOutlined';
import { COUNTED } from './offerWords';

const ICONS = {
  classes: SchoolOutlined,
  students: PeopleAltOutlined,
  assessments: GradingOutlined,
  quizzes: QuizOutlined,
};

/** Home's strip of numbers, without the zeros; no strip when there are only drafts, which it doesn't count. */
export function Counts({ counts }) {
  const some = COUNTED.filter(([what]) => counts[what]);
  if (!some.length) return null;
  return (
    <div className="mst-move-counts">
      {some.map(([what, one, many]) => {
        const Icon = ICONS[what];
        return (
          <div key={what}>
            <Icon aria-hidden="true" />
            <strong>{counts[what]}</strong>
            <span>{counts[what] === 1 ? one : many}</span>
          </div>
        );
      })}
    </div>
  );
}

/** The warm box above everything. `alert`: it came after a press, so a screen reader says it at once. */
export const WarmBox = ({ alert = false, children }) => (
  <div className="mst-move-alert" role={alert ? 'alert' : undefined}>
    {children}
  </div>
);

/** One point of the warm box: its icon, what it says in bold, and the rest. */
export const Point = ({ Icon, strong, children }) => (
  <>
    <Icon aria-hidden="true" />
    <div>
      <strong>{strong}</strong> {children}
    </div>
  </>
);

/** A text button at the end of a line or a row. */
export const TextButton = (props) => <Button className="mst-move-press" size="small" {...props} />;

/** A link in a line; `go(to)` closes the window and opens the page in the right space. Without `go`, only its words. */
export const To = ({ to, go, children }) =>
  go ? (
    <Link
      href={to}
      onClick={(event) => {
        event.preventDefault();
        go(to);
      }}
    >
      {children}
    </Link>
  ) : (
    children
  );

/** A sentence in which "1065-2" isn't broken at its dash. */
export const Whole = ({ text }) =>
  text.split(/(\S+-\S+)/).map((part, i) =>
    i % 2 ? (
      <span className="mst-move-fact" key={i}>
        {part}
      </span>
    ) : (
      part
    )
  );

/** "1041 · Yours: 8B · There: Priya Sample": a fact moves to the next line whole; no line begins or ends with a dot. */
export const Facts = ({ facts }) => (
  <span className="mst-move-facts">
    {facts.map((fact, i) => (
      <Fragment key={i}>
        <span className="mst-move-fact">{fact}</span>{' '}
      </Fragment>
    ))}
  </span>
);
