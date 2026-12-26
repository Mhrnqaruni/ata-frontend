// What a row of work begins with (Phase 1.71, design K17). One colour, one meaning: sand waits for somebody, green is all
// right, blue is a mark or a picture. The words beside it say the same, so a screen reader skips it.
// Area: family

import { KIND_ICONS } from './kindIcons';
import './score.css';

const Round = ({ look, children }) => (
  <span className="pa-sign" data-look={look} aria-hidden>
    {children}
  </span>
);

/**
 * `look`: 'open' waits for the child, 'need' for the parent, 'turns' is being made. Without one it's `percent`, from
 * percentOf(), and where there's none the picture of the `kind`.
 */
export default function Sign({ look, percent = null, kind }) {
  const Picture = KIND_ICONS[kind] ?? KIND_ICONS.quiz;
  if (look === 'open')
    return (
      <Round look="open">
        <svg viewBox="0 0 48 48">
          <circle cx="24" cy="24" r="21.5" />
        </svg>
      </Round>
    );
  if (look === 'need')
    return (
      <Round look="need">
        <b>!</b>
      </Round>
    );
  if (look === 'turns') return <Round look="turns" />;
  if (percent === null)
    return (
      <Round>
        <Picture />
      </Round>
    );
  // On a full circle: a ring that fills up reads as "so much is finished" in a list.
  return (
    <Round look={percent === 100 ? 'all' : 'some'}>
      <b>{percent}%</b>
    </Round>
  );
}
