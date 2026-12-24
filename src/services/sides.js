// The two sides of MySmartTeach, school ("teacher") and parents ("parent"), around a sign-in (Phase 1.71): the side used
// last in this tab, on this device and by this account, the side a link names, and where signing in leads. Plain rules.
// Area: identity

import { WIZARD_PATH } from '../areas/assessments/wizardDraft.js';
import { safeFamilyReturn } from '../areas/family/familyPaths.js';
import { JOIN_PATH } from '../areas/organizations/paths.js';
import { hasMode } from './accountModes.js';

const KEY = 'mst.side';
const HOMES = { teacher: '/', parent: '/family' };
const NAMES = { teacher: 'school', parent: 'parent' }; // the last word of /login/…, /register/… and /switch/…

export const formPath = (side) => `/register/${NAMES[side]}`;
export const switchPath = (side) => `/switch/${NAMES[side]}`;
export const sideHome = (side) => HOMES[side];
const known = (value) => (value in HOMES ? value : '');

// --- What the browser remembers. Storage is optional: a browser that refuses it only forgets the side. ---
function read(storage, key) {
  try {
    return globalThis[storage].getItem(key) || '';
  } catch {
    return '';
  }
}
function write(storage, key, value) {
  try {
    globalThis[storage].setItem(key, value);
  } catch {
    /* see above */
  }
}

/** A side's pages opened for this account: this tab, this device and the account's own place on it remember it. */
export function rememberSide(side, userId) {
  write('sessionStorage', KEY, side);
  write('sessionStorage', `${KEY}.user`, String(userId));
  write('localStorage', KEY, side);
  write('localStorage', `${KEY}.${userId}`, side);
}

/** Signing out: this tab forgets who sat here; the device keeps its side, which /login is light or dark like (look.js). */
export function leaveSide() {
  write('sessionStorage', KEY, '');
  write('sessionStorage', `${KEY}.user`, '');
}

export const deviceSide = () => known(read('localStorage', KEY));

// --- The side that a link names (F1.4 of the follow-up). There's one sign-in, /login. /login/parent and /login/school stay
// as doors to it (Door.jsx): our emails name them, and so does "I have an account" under each side's form. With
// `?chosen=1` a door hands its side on in the step to /login, not in a variable: whoever goes back has left it behind. ---

/** The sign-in for somebody at one side's form: that side opens afterwards. The address's query (`?next=`) goes along. */
export function signInAs(side, search = '') {
  const params = new URLSearchParams(search);
  params.set('chosen', '1');
  return `/login/${NAMES[side]}?${params}`;
}

/** What a door hands on: { search, side }, the query without `chosen`, and its side, or '' when nobody chose it. */
export function throughDoor(side, search) {
  const params = new URLSearchParams(search ?? '');
  const named = params.get('chosen') === '1' ? side : '';
  params.delete('chosen');
  const rest = params.toString();
  return { search: rest ? `?${rest}` : '', side: named };
}

// --- The page somebody wanted when they had to sign in: `?next=` (a sign-in that ran out, an invitation), which can be
// typed by anybody and so opens nothing but these three kinds, or the page that a guard sent here from. ---
function wanted(next, from) {
  const family = safeFamilyReturn(next) || safeFamilyReturn(from ? `${from.pathname}${from.search || ''}` : '');
  if (family) return family;
  if (next === WIZARD_PATH) return WIZARD_PATH;
  const page = from?.pathname ?? '';
  return page === '/' || page.startsWith('/switch/') ? '' : page; // "/" is only where the app opens; a form is no page
}
const sideOf = (page) => (/^\/family(\/|$|\?)/.test(page) ? 'parent' : 'teacher');

/** The side an account opens by itself: this tab's, else the one used last on this device, else anywhere (D6). */
export function ownSide(user, { tab = true } = {}) {
  const wishes = [
    tab ? read('sessionStorage', KEY) : '',
    read('localStorage', `${KEY}.${user.id}`),
    user.lastSide,
    user.role,
  ];
  return wishes.find((side) => known(side) && hasMode(user, side)) || (hasMode(user, 'teacher') ? 'teacher' : 'parent');
}
export const ownHome = (user) => HOMES[ownSide(user)];

/**
 * Whether "/", typed or bookmarked, belongs to this account's parent side. The teacher's own Home button, a reload and
 * "open in a new tab" stay with the teacher's Home: only a page loaded there by itself (React Router's first `key`)
 * counts, and not one that a page of ours opened (`cameFrom`: document.referrer).
 */
export function startsAsParent(user, { pathname, key }, { cameFrom = '', origin = '' } = {}) {
  if (pathname !== '/') return false;
  if (!hasMode(user, 'teacher')) return true;
  const inside = Boolean(origin) && cameFrom.startsWith(origin);
  return key === 'default' && !inside && ownSide(user) === 'parent';
}

// Goes to a page of a side; an account without that side gets its short form first, which goes on to the page (D8, D16).
function open(user, side, to) {
  if (hasMode(user, side)) return { to };
  return { to: switchPath(side), state: { from: { pathname: to }, signedIn: true } };
}

/**
 * Where signing in leads (design A1): { to, state }. The first that fits: the page that was asked for; the plans, while a
 * voucher's code waits; the side that a link named; the account's own side.
 * - `next`: the `?next=` value; `from`: the location that a guard sent here; `side`: what a door handed on;
 * - `keptPath`: the wizard's kept set-up for this person (wizardDraft.returnPath()), '' for none;
 * - `voucher`: whether this tab keeps a voucher's code.
 */
export function landing({ user, next, from, side = '', keptPath = '', voucher = false }) {
  // Somebody else signs in where a page ran out: that page isn't theirs, so they get their own Home (QA R2-3).
  const satHere = read('sessionStorage', `${KEY}.user`);
  const stranger = Boolean(satHere) && satHere !== String(user.id);
  const page = wanted(next, from);
  if (page && (!stranger || page === JOIN_PATH)) {
    if (page === JOIN_PATH) return { to: page }; // the invitation's page says itself what's needed
    return open(user, sideOf(page), page === WIZARD_PATH ? keptPath || '/' : page);
  }
  if (voucher) return open(user, 'teacher', '/plans');
  if (known(side)) return open(user, side, HOMES[side]);
  return { to: HOMES[ownSide(user, { tab: !stranger })] };
}

/**
 * Where the sign-in page sends people back to after an expiry: a family page with its query, the invite page, or the
 * wizard's address, never a retry's (services/api.js). '' for any other page, which signs in afresh.
 */
export function expiryNext(pathname, search) {
  const family = safeFamilyReturn(`${pathname}${search || ''}`);
  if (family) return family;
  const retry = new URLSearchParams(search || '').has('retryJobId');
  return pathname === WIZARD_PATH && !retry ? WIZARD_PATH : '';
}
