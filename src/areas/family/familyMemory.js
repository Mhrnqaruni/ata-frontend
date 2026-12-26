// What the parent side remembers in this browser (C-7, C-1): the child used last, on the device since Phase 1.71, so that
// Home opens the same child tomorrow. Storage is optional: without it nothing fails.
// Area: family

import { childOf } from './familyPaths.js';

const key = (userId) => `mst.family.child.${userId}`;

export const currentChild = {
  read: (userId) => {
    try {
      return (userId && localStorage.getItem(key(userId))) || '';
    } catch {
      return '';
    }
  },
  write: (userId, childId) => {
    try {
      if (userId && childId) localStorage.setItem(key(userId), childId);
    } catch {
      /* Storage is optional. */
    }
  },
};

/** Every family page records its child, which becomes the current one. */
export function rememberPage(userId, pathname) {
  currentChild.write(userId, childOf(pathname));
}
