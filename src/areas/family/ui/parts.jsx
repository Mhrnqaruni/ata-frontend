// The parent side's parts (Phase 1.71, design.md; their look is parent.css): title, buttons, the big choice, rows, marks,
// waiting steps and messages. Every parent page and the way in are built from these, so all of them behave the same.
// Area: family

import { Fragment, useEffect, useLayoutEffect, useRef } from 'react';
import { Link, useLocation, useNavigationType } from 'react-router-dom';
import CheckCircleRounded from '@mui/icons-material/CheckCircleRounded';
import ChevronRightRounded from '@mui/icons-material/ChevronRightRounded';
import ErrorRounded from '@mui/icons-material/ErrorRounded';
import HelpRounded from '@mui/icons-material/HelpRounded';
import InfoRounded from '@mui/icons-material/InfoRounded';
import RemoveRounded from '@mui/icons-material/RemoveRounded';
import { wordStyle } from './bigger';

/** Whatever can be pressed: a link when it leads to a page (`to`), otherwise a button. While `busy`, a press does nothing. */
export function Press({ to, busy = false, onClick, type = 'button', ...rest }) {
  if (to && !busy) return <Link to={to} onClick={onClick} {...rest} />;
  return <button type={type} aria-disabled={busy || undefined} onClick={busy ? undefined : onClick} {...rest} />;
}

/** The big button: `second` is the white one, `busy` keeps its place and says `busyWords`. */
export function Button({ icon: Icon, second, inline, busy = false, busyWords = 'One moment…', children, ...rest }) {
  return (
    <Press
      className="pa-btn"
      busy={busy}
      data-second={second ? '' : undefined}
      data-inline={inline ? '' : undefined}
      {...rest}
    >
      {Icon && !busy ? <Icon aria-hidden /> : null}
      {busy ? busyWords : children}
    </Press>
  );
}

/**
 * The small button: every action beside the page's big one. `plain`, on the card's white, is for what changes a mark or puts
 * something off. Inside a sentence it's a link with a line under it; its words are one piece, so that they get one line.
 */
export const Quiet = ({ icon: Icon, plain, children, ...rest }) => (
  <Press className="pa-link" data-icon={Icon ? '' : undefined} data-plain={plain ? '' : undefined} {...rest}>
    {Icon ? <Icon aria-hidden /> : null}
    <span>{children}</span>
  </Press>
);

/** Small buttons side by side, in the middle; a new line when there's no room. */
export const QuietLinks = ({ children }) => <div className="pa-links">{children}</div>;

/** The big choice with an icon, a title and a small line; `first` is the page's blue one. */
export function Choice({ icon: Icon, title, hint, first, ...rest }) {
  return (
    <Press className="pa-choice" data-first={first ? '' : undefined} {...rest}>
      <span className="pa-tile">{typeof Icon === 'string' ? Icon : <Icon aria-hidden />}</span>
      <span>
        <span className="pa-choice-title">{title}</span>
        {hint ? <span className="pa-choice-hint">{hint}</span> : null}
      </span>
      <ChevronRightRounded aria-hidden />
    </Press>
  );
}

const appTitle = globalThis.document?.title ?? ''; // index.html's, for the pages that name no tab

// The first page after a load keeps the browser's focus; every later page puts it on its title (WCAG 2.4.3).
let firstPage = true;

let titled = null; // the visit whose title stood last

/**
 * A page begins at its top, also one that takes another's place at the same address (a result after "We're checking").
 * Where the address names a part of the page (Settings' "#switch"), it begins there.
 * After "Back" the browser finds the old place by itself.
 */
function useTop() {
  const { key, hash } = useLocation();
  const visit = useRef({ key, part: hash.slice(1), back: useNavigationType() === 'POP' });
  useLayoutEffect(() => {
    const { key, part, back } = visit.current;
    const place = part && document.getElementById(part);
    if (!back || key === titled) {
      if (place) place.scrollIntoView();
      else window.scrollTo(0, 0);
    }
    titled = key;
  }, []);
}

/**
 * A page's title, once per page. It names the tab, too: `tab`, or the title when it's plain text. Never a child's name.
 * `asks`: the words of the question the child is asked there; in bigger writing its letters give way to a long word.
 */
export function Title({ children, tab, centre = false, asks }) {
  const heading = useRef(null);
  useTop();
  useEffect(() => {
    if (firstPage) firstPage = false;
    else heading.current?.focus({ preventScroll: true });
  }, []);
  const name = tab ?? (typeof children === 'string' ? children : '');
  useEffect(() => {
    document.title = name ? `${name} · MySmartTeach` : 'MySmartTeach';
    return () => {
      document.title = appTitle;
    };
  }, [name]);
  return (
    <h1
      ref={heading}
      tabIndex={-1}
      className="pa-h1"
      data-asks={asks ? '' : undefined}
      style={asks ? wordStyle(asks) : centre ? { textAlign: 'center' } : undefined}
    >
      {children}
    </h1>
  );
}

/** Rows in one card, with a fine line between them; each one is an <li>. */
export const Rows = ({ children, ...rest }) => (
  <ul className="pa-card" data-list="" {...rest}>
    {children}
  </ul>
);

/** "5 right, 3 not right, 2 not done yet": a line without room for all of it ends after a comma or a dot, not in a part. */
export const Parts = ({ words }) =>
  words.match(/.+?(?:[,·](?= )|$)/gs)?.map((part, n) => (
    <Fragment key={n}>
      {n ? ' ' : null}
      <span className="pa-bit">{part.trim()}</span>
    </Fragment>
  ));

/**
 * One row of `Rows` that leads somewhere: an icon, a title and a small line under it. `lead` stands in the icon's place:
 * a round sign (Sign.jsx, Score.jsx), or a child's letter (Frame.jsx). `end` stands in the arrow's place.
 */
export function Row({ icon: Icon, lead, title, small, end = <ChevronRightRounded aria-hidden />, ...rest }) {
  return (
    <li>
      <Press
        className={lead ? 'pa-row pa-work' : 'pa-row'}
        style={Icon || lead ? undefined : { gridTemplateColumns: 'minmax(0, 1fr) auto' }}
        {...rest}
      >
        {lead}
        {Icon ? <Icon aria-hidden /> : null}
        <span>
          <b dir="auto">{title}</b>
          {small ? (
            <span className="pa-small">{typeof small === 'string' ? <Parts words={small} /> : small}</span>
          ) : null}
        </span>
        {end}
      </Press>
    </li>
  );
}

const MARKS = {
  right: { icon: CheckCircleRounded, words: 'Right', colour: { 'data-right': '' } },
  not: { icon: ErrorRounded, words: 'Not right', colour: { 'data-not': '' } },
  none: { icon: RemoveRounded, words: 'No answer yet' },
  unsure: { icon: HelpRounded, words: 'We’re not sure' },
  can: { icon: CheckCircleRounded, words: (name) => `${name} can do this`, colour: { 'data-right': '' } },
  more: { icon: ErrorRounded, words: 'Practise this more', colour: { 'data-not': '' } },
};

/** A sign, a word and a colour, never the colour alone. `kind`: right, not, none, unsure, can (with `name`) or more. */
export function Mark({ kind, name = '' }) {
  const { icon: Icon, words, colour } = MARKS[kind];
  return (
    <span className="pa-mark" {...colour}>
      <Icon aria-hidden />
      {typeof words === 'function' ? words(name) : words}
    </span>
  );
}

/** What's done, what's happening and what comes. `steps`: [{ words, state: 'done' | 'now' | '' }]. */
export const Steps = ({ steps }) => (
  <ol className="pa-steps">
    {steps.map(({ words, state }) => (
      <li key={words} data-done={state === 'done' ? '' : undefined} data-now={state === 'now' ? '' : undefined}>
        {words}
      </li>
    ))}
  </ol>
);

/** A message over a button: what went wrong (red), that it worked (`good`), or something to know (`say`). */
export function Message({ kind = 'wrong', children }) {
  const Icon = { good: CheckCircleRounded, say: InfoRounded }[kind] ?? ErrorRounded;
  const box = useRef(null);
  // What went wrong comes into sight: on a phone it can stand under the pressed button, below the screen.
  useEffect(() => {
    if (kind === 'wrong') box.current.scrollIntoView({ block: 'nearest' });
  }, [kind]);
  return (
    <div ref={box} className="pa-alert" data-kind={kind} role={kind === 'wrong' ? 'alert' : 'status'}>
      <Icon aria-hidden />
      <span>{children}</span>
    </div>
  );
}

/** The shape of a page that's still loading. */
export const Shape = ({ parts = 3 }) => (
  <div className="pa-shape" role="status" aria-label="Loading">
    {Array.from({ length: parts + 1 }, (_, n) => (
      <i key={n} />
    ))}
  </div>
);
