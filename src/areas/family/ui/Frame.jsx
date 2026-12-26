// The frame of the parent side (Phase 1.71, design B1): three places, Home, the child's work and Settings, in a bar on a
// phone and a panel from 900 px on; every other page has "‹ Home" on top. OpenPage is for pages before the sign-in.
// Area: family

import { Link, useLocation, useNavigate } from 'react-router-dom';
import ArrowBackRounded from '@mui/icons-material/ArrowBackRounded';
import HomeRounded from '@mui/icons-material/HomeRounded';
import KeyboardArrowDownRounded from '@mui/icons-material/KeyboardArrowDownRounded';
import MenuBookRounded from '@mui/icons-material/MenuBookRounded';
import SettingsRounded from '@mui/icons-material/SettingsRounded';
import { useThemeMode } from '../../../hooks/useThemeMode';
import { useServerWatch } from '../../../services/serverWatch';
import logoOnLight from '../../../assets/mst_logo_dark_no_bg.png';
import logoOnDark from '../../../assets/mst_logo_no_bg.png';
import { familyPath } from '../familyPaths';
import { theirs } from '../familyWords';
import { biggerWriting } from '../helps';
import { useFamily } from '../useFamily';
import { isolated } from './inSentence';
import './bigger.css';
import './frame.css';

const SETTINGS = '/family/settings';
const COLOURS = 4; // for the children's circles, in the order they were added; then from the start (frame.css)
const SHORT_NAME = 6; // letters of a name that fit into the bar at 320 px with "’s work" (design B1, measured)

/** MySmartTeach's name as a picture; the one for the dark has a white edge around its letters. */
export function Logo() {
  const { mode } = useThemeMode();
  return <img className="pa-logo" src={mode === 'dark' ? logoOnDark : logoOnLight} alt="MySmartTeach" />;
}

/** The first letter of a child's name in a circle, in the child's own colour. */
export function Face({ child }) {
  const { children } = useFamily(); // the newest comes first
  const place = children.length - 1 - children.findIndex(({ id }) => id === child.id);
  return (
    <span className="pa-face" data-kid={place % COLOURS} aria-hidden>
      {[...(child.displayName ?? '').trim()][0]?.toUpperCase() ?? '?'}
    </span>
  );
}

/** The child on top, from two children on: the letter, the name and the year. It opens "Who needs help?". */
const ChildButton = ({ child: { displayName: name, gradeLevel: year }, child }) => (
  <Link
    className="pa-child"
    to="/family/children"
    aria-label={`${[name, year].filter(Boolean).join(', ')}. Choose another child`}
    data-mst="change-child"
  >
    <Face child={child} />
    <span className="pa-child-words">
      <b dir="auto">{name}</b>
      {year ? <span>{year}</span> : null}
    </span>
    <KeyboardArrowDownRounded aria-hidden />
  </Link>
);

function Bar({ now, inside = false }) {
  const { child, children } = useFamily();
  const name = child?.displayName ?? '';
  const places = [
    { place: 'home', icon: HomeRounded, words: 'Home', to: familyPath(child?.id) },
    child && {
      place: 'work',
      icon: MenuBookRounded,
      words: `${theirs(name)} work`,
      short: 'Work',
      long: [...name].length > SHORT_NAME,
      to: familyPath(child.id, 'work'),
    },
    { place: 'settings', icon: SettingsRounded, words: 'Settings', to: SETTINGS },
  ].filter(Boolean);
  return (
    <nav className="pa-bar" data-inside={inside ? '' : undefined} aria-label="Main">
      <span className="pa-panel">
        <Logo />
        {child && children.length > 1 ? <ChildButton child={child} /> : null}
      </span>
      {places.map(({ place, icon: Icon, words, short, long, to }) => (
        <Link
          key={place}
          to={to}
          aria-current={place === now ? 'page' : undefined}
          data-long={long ? '' : undefined}
          data-mst={`place-${place}`}
        >
          <Icon aria-hidden />
          <span className={short ? 'pa-wide-words' : undefined}>{words}</span>
          {short ? <span className="pa-short-words">{short}</span> : null}
        </Link>
      ))}
    </nav>
  );
}

const Skip = () => (
  <a className="pa-skip" href="#page">
    Skip to the page
  </a>
);

/** One line while there's no internet. The page stays whole, so that what's on it can still be read out (design B12). */
function Offline({ words = 'No internet just now. You can read what’s here.' }) {
  const { cause } = useServerWatch();
  return (
    <p className="pa-offline" role="status">
      {cause === 'offline' ? words : null}
    </p>
  );
}

/** One of the three places. `place`: home, work or settings. `end` stands at the right of the top bar. */
export function PlacePage({ place, end = null, children }) {
  const { child, children: all } = useFamily();
  return (
    <div className="pa pa-in pa-has-panel">
      <Skip />
      <header className="pa-top">
        {child && all.length > 1 ? <ChildButton child={child} /> : <Logo />}
        <span className="pa-top-end">{end}</span>
      </header>
      <Offline />
      <main id="page" className="pa-col pa-has-bar" data-wide="">
        {children}
      </main>
      <Bar now={place} />
    </div>
  );
}

const WAY_BACK = {
  home: (child) => ['Home', familyPath(child?.id)],
  // The sign in front keeps the words in order with a name that runs from right to left (the span is dir="auto").
  work: (child) => [`\u200E${theirs(isolated(child?.displayName ?? ''))} work`, familyPath(child?.id, 'work')],
  settings: () => ['Settings', SETTINGS],
};

/**
 * Where the list lies below in the browser's history, the arrow goes back to it, with its words and its place. `listBelow`
 * is true when it's right below, or says how many steps below.
 */
function useBackToList() {
  const { state } = useLocation();
  const navigate = useNavigate();
  return (press) => {
    if (!state?.listBelow || press.metaKey || press.ctrlKey || press.shiftKey || press.altKey) return;
    press.preventDefault();
    navigate(-Number(state.listBelow));
  };
}

/**
 * Any other page. `from` is the place it belongs to (home, work or settings), which "‹ Home" leads back to; `backTo` gives
 * another address instead, with `backWords`, and `backState` its state when it's a page that doesn't lie below: the arrow
 * opens it over this one. `foot` stays at the bottom, `end` at the right of the top bar. `offline` is the line without
 * internet, where it isn't "You can read what's here". `childReads`: a page of the child's own, where the writing is
 * bigger while that's ticked (follow-up, design C11).
 */
export function InnerPage({
  from = 'home',
  backTo,
  backWords = 'Back',
  backState,
  end = null,
  foot = null,
  offline,
  childReads = false,
  children,
}) {
  const { child } = useFamily();
  const [words, to] = backTo ? [backWords, backTo] : WAY_BACK[from](child);
  const backToList = useBackToList();
  return (
    <div className="pa pa-in" data-bigger={childReads && biggerWriting(child) ? '' : undefined}>
      <Skip />
      <header className="pa-top">
        <Link className="pa-back" to={to} state={backState} onClick={backState ? null : backToList} data-mst="back">
          <ArrowBackRounded aria-hidden />
          <span dir="auto">{words}</span>
        </Link>
        <span className="pa-top-end">{end}</span>
      </header>
      <Offline words={offline} />
      <main id="page" className="pa-col" data-wide="">
        {children}
      </main>
      {foot}
      <Bar now={from} inside />
    </div>
  );
}

/** A page before the sign-in, or the one short page of the other side: the logo and one column. */
export const OpenPage = ({ children }) => (
  <main className="pa pa-col">
    <Offline />
    <Logo />
    {children}
  </main>
);
