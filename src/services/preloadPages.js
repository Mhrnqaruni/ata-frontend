// Loads the teacher pages' code ahead, one page at a time while the browser is idle, once the open page has loaded.
// Page code only, never data; it waits while offline and holds back on data saver or a slow connection (#452).
// Area: platform

import { pageSettled } from './pageViews.js';

const WAIT_MS = 1000; // before the first turn, and between checks while the open page loads or the tab is offline
const SLOW = new Set(['slow-2g', '2g', '3g']); // D7. navigator.connection exists in Chromium only
const holdBack = () => Boolean(navigator.connection?.saveData || SLOW.has(navigator.connection?.effectiveType));

// pages: lazyPage() components, in order. Returns the stop function. Each turn waits for a timer, then for idle time
// where the browser has requestIdleCallback (Safari doesn't, so the timer stands in). A turn stops for good at the end
// of the list or on data saver or a slow connection; it checks again after WAIT_MS while the open page is loading or
// the tab is offline; otherwise it loads the next page, and the next turn waits until that load has finished. A failed
// load ends it too, since a browser may keep a failed import's error until a reload (WHATWG html#6768).
export function preloadWhenIdle(pages, settled = pageSettled) {
  let next = 0;
  let stopped = false;
  let timer = null;
  let idle = null;
  const later = (ms) => {
    timer = setTimeout(() => {
      timer = null;
      if (typeof requestIdleCallback === 'function') idle = requestIdleCallback(turn);
      else turn();
    }, ms);
  };
  function turn() {
    idle = null;
    if (stopped || next >= pages.length || holdBack()) return;
    if (!settled() || navigator.onLine === false) return later(WAIT_MS);
    pages[next++].preload().then(
      () => {
        if (!stopped) later(0);
      },
      () => {} // a failed load: no next turn
    );
  }
  later(WAIT_MS);
  return () => {
    stopped = true;
    clearTimeout(timer);
    if (idle !== null) cancelIdleCallback(idle);
  };
}
