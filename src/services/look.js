// The app's two looks (Phase 1.71, D22): the school side's glass and the parent side's exercise book, each with its own
// light or dark and its own memory. index.html's first script does the same before the first paint: keep them alike.
// Area: platform

import { deviceSide } from './sides.js';

export const LOOKS = {
  school: { key: 'themeMode', start: 'dark', ground: { light: '#f4f6fc', dark: '#060a1a' } },
  parent: { key: 'mst.parent.look', start: 'light', ground: { light: '#f8faff', dark: '#13201d' } },
};

// The addresses that wear the parent look before anything else is known.
const PARENT_PAGE = /^\/(family|parents|register\/parent|switch\/parent|reset-password\/parent)(\/|$)/;
// The one sign-in, with its two doors, and the question after "Sign up" are for both sides (design C1 of the follow-up).
// They wear the school's glass.
const SHARED_PAGE = /^\/(login(\/|$)|register\/?$)/;

/** The look an address wears: 'parent' or 'school'. */
export const lookOf = (pathname) => (PARENT_PAGE.test(pathname || '') ? 'parent' : 'school');
export const isShared = (pathname) => SHARED_PAGE.test(pathname || '');

/**
 * Whose light or dark an address has, 'parent' or 'school': that of its look. A shared page is as light or dark as the
 * side used last on this device, so whoever signs out of a light exercise book doesn't stand before a dark page.
 */
export function memoryOf(pathname) {
  if (!isShared(pathname)) return lookOf(pathname);
  return deviceSide() === 'parent' ? 'parent' : 'school';
}

/** The look's kept choice, 'light' or 'dark', or how it starts when nothing was kept or the storage is closed. */
export function keptMode(look, storage) {
  const { key, start } = LOOKS[look];
  try {
    const kept = (storage ?? globalThis.localStorage).getItem(key);
    return kept === 'light' || kept === 'dark' ? kept : start;
  } catch {
    return start;
  }
}

export function keepMode(look, mode, storage) {
  try {
    (storage ?? globalThis.localStorage).setItem(LOOKS[look].key, mode);
  } catch {
    /* Without storage the choice holds for this visit. */
  }
}
