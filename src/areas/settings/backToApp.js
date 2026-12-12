// The rules behind "Back to app" in Settings (Phase 1.61, SOT-3, QA Q55): which pages are remembered, the storage key and
// how an address is read and kept. Pure, so it is tested; useBackToApp.js holds the hooks.
// Area: settings

import { inSettings } from './sections';

export const HOME = '/';

// Addresses that only send the teacher into Settings: remembering one would make "Back to app" loop.
const SKIPPED = ['/organisation'];

/** Whether this path is a page "Back to app" may return to. */
export const isRememberable = (pathname) =>
  !inSettings(pathname) && !SKIPPED.some((path) => pathname === path || pathname.startsWith(`${path}/`));

/** One address for each teacher and space, so a switch never brings back a page of the other space. */
export const backKey = (userId, spaceId) => `mst.back.${userId ?? 'anon'}.${spaceId ?? 'personal'}`;

/** The stored address, or null when there is none or it isn't a page of this app (a stored value is never trusted). */
export function readBack(storage, key) {
  try {
    const address = storage?.getItem(key) ?? '';
    const path = address.split(/[?#]/)[0];
    return address.startsWith('/') && !address.startsWith('//') && isRememberable(path) ? address : null;
  } catch {
    return null; // storage can be blocked: the link then goes Home
  }
}

/** Keeps `pathname + search` as the page to come back to, unless Settings (or a redirect into it) is open. */
export function rememberBack(storage, key, { pathname, search = '' }) {
  if (!isRememberable(pathname)) return;
  try {
    storage?.setItem(key, `${pathname}${search}`);
  } catch {
    /* the page just isn't remembered */
  }
}
