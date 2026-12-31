// The space a teacher works in (Phase 1.51, SOT-2): Personal, or their one organisation. It keeps the choice per tab
// and per user, decides where a tab starts, and gives the X-MST-Space header and the refusals the server can send.
// Area: organizations

import { follow } from '../areas/assessments/wizardDraft.js';
import { resetTeacherSession } from './queryCache.js';

/** Personal is the space with no id: what the server uses when a request carries no header. Never changed. */
export const PERSONAL = Object.freeze({ id: null, name: null });

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** This tab's space (sessionStorage, which a tab opened from another starts with a copy of) and the one used last. */
export const tabKey = (userId) => `mst-space-tab:${userId}`;
export const lastKey = (userId) => `mst-space-last:${userId}`; // localStorage: the last space used in this browser

// ── What is stored ───────────────────────────────────────────────────────────────────────────────

function read(storage, key) {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null; // blocked storage: the tab just starts in Personal
  }
}

function write(storage, key, value) {
  try {
    if (value === null) storage?.removeItem(key);
    else storage?.setItem(key, value);
  } catch {
    /* the choice just isn't remembered */
  }
}

/** A stored space as { id, name }, or null when nothing readable is stored. Sign-out keeps only the bare id. */
export function readSpace(raw) {
  if (typeof raw !== 'string' || !raw) return null;
  let value = raw;
  try {
    value = JSON.parse(raw);
  } catch {
    /* a bare id */
  }
  if (typeof value === 'string') return UUID.test(value) ? { id: value, name: null } : null;
  if (!value || typeof value !== 'object') return null;
  if (value.id === null) return PERSONAL;
  if (typeof value.id !== 'string' || !UUID.test(value.id)) return null;
  return { id: value.id, name: typeof value.name === 'string' && value.name ? value.name.slice(0, 200) : null };
}

/**
 * Where a tab starts (SOT-2, round 3): its own space first (a tab opened from another keeps its opener's), then the
 * last space used in this browser. Where nobody ever chose one: `work`, the organisation that has all of the teacher's
 * work ({ id, name }; Phase 1.58), else Personal. Only the signed-in user's keys are read, so another account's space
 * can never carry over. `storage` is { session, local }.
 */
export function startingSpace(storage, userId, work = null) {
  if (!userId) return PERSONAL;
  const own = readSpace(read(storage?.session, tabKey(userId)));
  return own ?? readSpace(read(storage?.local, lastKey(userId))) ?? work ?? PERSONAL;
}

/** The X-MST-Space value: the organisation's id, and only while the teacher shell is open. Personal sends none. */
export const headerValue = (space, shellOpen) => (shellOpen && space?.id ? space.id : null);

/** The `sub` of a stored sign-in token (the user's id), or null if it can't be read. No signature check is needed. */
export function tokenSubject(token) {
  try {
    const payload = String(token).split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const sub = JSON.parse(atob(payload)).sub;
    return typeof sub === 'string' && sub ? sub : null;
  } catch {
    return null;
  }
}

/** The close code of a host's live socket when the server says the host is out of the organisation (SOT-2, Q57). */
export const SPACE_CLOSE_CODE = 4403;

// ── The refusals ─────────────────────────────────────────────────────────────────────────────────

// The codes that say this tab's space is gone: the person was removed or left, the stored id is bad, or (Phase 1.52) an admin
// deleted the organisation, which has its own dialog.
const SPACE_GONE = ['SPACE_ACCESS_ENDED', 'SPACE_INVALID', 'ORGANIZATION_DELETED'];

/**
 * What a failed teacher call says about the space, as { code, saved }, or null for any other error. The code sits
 * beside `detail` (SOT-2, round 3 Q6). `saved` is true when the call was a save, known from its method.
 */
export function spaceRefusal(error) {
  const code = error?.response?.data?.code;
  if (!SPACE_GONE.includes(code)) return null;
  const method = String(error.config?.method || 'get').toLowerCase();
  return { code, saved: !['get', 'head'].includes(method) };
}

/** Where switching lands: the same section's main page (SOT-11, Q76); a tool stays on its own page. */
export function landingPath(pathname) {
  const path = String(pathname || '/');
  if (/^\/classes(\/|$)/.test(path)) return '/classes';
  if (/^\/students(\/|$)/.test(path)) return '/students';
  if (/^\/assessments(\/|$)/.test(path)) return '/assessments';
  if (/^\/quizzes(\/|$)/.test(path)) return '/quizzes';
  if (/^\/chat(\/|$)/.test(path)) return '/chat';
  const tool = /^\/tools(?:\/[^/]+)?(?=\/|$)/.exec(path);
  return tool ? tool[0] : '/';
}

// ── This tab's space, in memory ──────────────────────────────────────────────────────────────────

function browser() {
  try {
    return { session: globalThis.sessionStorage, local: globalThis.localStorage };
  } catch {
    return {};
  }
}

// Set at module load from the stored token's user, so even a call made before any page mounts has the right space.
const first = () => {
  const userId = tokenSubject(read(browser().local, 'authToken'));
  return { userId, space: startingSpace(browser(), userId) };
};
let state = first();
let shellOpen = false;
const listeners = new Set();
const announce = () => listeners.forEach((listener) => listener());
const endedListeners = new Set();

export const currentSpace = () => state.space;
export const subscribeSpace = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};
/** The header for the call being made now. */
export const spaceHeader = () => headerValue(state.space, shellOpen);
/** The teacher shell opens the header while it's mounted, and closes it when it goes. Returns the closer. */
export function openShell() {
  shellOpen = true;
  return () => {
    shellOpen = false;
  };
}

function remember(userId, space, { last = true } = {}) {
  const { session, local } = browser();
  const text = JSON.stringify({ id: space.id, name: space.name });
  write(session, tabKey(userId), text);
  if (last) write(local, lastKey(userId), text);
}

/**
 * Starts for the signed-in person: the shell calls it on each render, and it does nothing for one who has entered. Their
 * `startSpace` is the organisation that has all of their work, or null; a set-up kept in Personal goes along to it.
 */
export function enterUser(user) {
  const userId = user?.id;
  if (!userId || (state.entered && state.userId === userId)) return;
  const work = user.startSpace ?? null;
  const space = startingSpace(browser(), userId, work);
  if (work && space.id === work.id) follow(work.id);
  state = { userId, space, entered: true };
  remember(userId, space, { last: false }); // this tab keeps it, also after a reload, whatever another tab then chooses
}

/** Makes `next` ({ id, name }; none is Personal) this tab's space, and the last one used in this browser. */
export function chooseSpace(next) {
  const space = next?.id ? { id: next.id, name: next.name || null } : PERSONAL;
  if (space.id === state.space.id && space.name === state.space.name) return;
  state = { ...state, space };
  if (state.userId) remember(state.userId, space);
  announce();
}

/**
 * Sign-out, or a session that expired: this tab's choice goes, and the last space keeps only its id, so the next
 * sign-in still opens it but the next person at this computer can't read the organisation's name (round 3 Q3, Q4).
 */
export function leaveSpaces() {
  const { userId } = state;
  if (userId) {
    const { session, local } = browser();
    write(session, tabKey(userId), null);
    write(local, lastKey(userId), readSpace(read(local, lastKey(userId)))?.id ?? null);
  }
  state = { userId: null, space: PERSONAL };
  announce();
}

/** Tells `listener` when this person is out of the organisation they were in: ({ id, name, saved, silent, deleted }). */
export function onSpaceEnded(listener) {
  endedListeners.add(listener);
  return () => endedListeners.delete(listener);
}

/**
 * The organisation is gone for this person (SPACE_ACCESS_ENDED, a closed host socket, or the server's spaces not
 * listing it; or ORGANIZATION_DELETED, which says an admin deleted it) or the stored id is bad (SPACE_INVALID, which goes
 * without a word). The tab is back in Personal, the cache starts afresh, and the shell hears of it. False when the tab
 * was in Personal already.
 */
export function endSpace({ code = 'SPACE_ACCESS_ENDED', saved = false } = {}) {
  const gone = state.space;
  if (!gone.id) return false;
  resetTeacherSession(); // first, so a call that's still out is dropped as old and no error screen flashes
  chooseSpace(PERSONAL);
  const deleted = code === 'ORGANIZATION_DELETED';
  endedListeners.forEach((listener) => listener({ ...gone, saved, silent: code === 'SPACE_INVALID', deleted }));
  return true;
}
