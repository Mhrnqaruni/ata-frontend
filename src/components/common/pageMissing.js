// Stands where a page would, when the page's code couldn't be loaded, and fetches it again by itself (Phase 1.71,
// step 0.6): a few quick tries, then whenever the net is back. The frame and its menu stay. lazyPage() shows it.
// Area: platform

import { createElement as h, useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@mui/material';
import { appAnswers, getWatch, subscribeWatch } from '../../services/serverWatch.js';

const QUICK_MS = [1000, 2000, 4000]; // a short blip is over within these
const SLOW_MS = 15000; // then now and again, for a net that comes back without saying so
export const MISSING_WORDS = {
  lost: "No internet just now. We'll try again when it's back.",
  stuck: "This page didn't open. Please try again.",
};

// The one reload a page's part may have by itself, remembered in this tab so that it can never loop.
const reloadKey = (part) => `mst.reloadedFor:${part}`;
export function forgetReload(part) {
  try {
    sessionStorage.removeItem(reloadKey(part));
  } catch {
    /* Nothing was remembered. */
  }
}
function firstReload(part) {
  try {
    if (sessionStorage.getItem(reloadKey(part))) return false;
    sessionStorage.setItem(reloadKey(part), '1');
    return true;
  } catch {
    return false; // It couldn't be remembered, so no reload by itself.
  }
}

/**
 * `part` names the page's code, `again()` loads it once more in place and `pageProps` are the page's own. When the app
 * answers and the code still won't load (a new release, or a browser that keeps a failed load), the page reloads.
 */
export default function PageMissing({ part, again, pageProps }) {
  const [state, setState] = useState('looking'); // 'looking', then 'lost' (no net) or 'stuck' (net, but no page)
  const [busy, setBusy] = useState(false);
  const [Page, setPage] = useState(null);
  const trying = useRef(false);
  const settled = useRef(false); // a reload was asked for, or it was given up: the timers do nothing more
  const attempt = useCallback(
    async (asked = false) => {
      if (trying.current && !asked) return; // a press always gets its own try
      trying.current = true;
      if (asked) setBusy(true);
      try {
        if (!(await appAnswers())) return setState('lost');
        try {
          const module = await again();
          setPage(() => module.default);
        } catch (error) {
          const reload = asked || firstReload(part);
          // Reported as an uncaught error is, so our logs hear once of a page nobody can open.
          if (!reload && !settled.current) window.reportError?.(error);
          settled.current = true;
          if (reload) return window.location.reload();
          setState('stuck');
        }
      } finally {
        trying.current = false;
        if (asked) setBusy(false);
      }
    },
    [again, part]
  );
  const missing = !Page;
  useEffect(() => {
    if (!missing) return undefined;
    const now = () => void attempt();
    const timed = () => void (settled.current || attempt());
    now();
    const quick = QUICK_MS.map((ms) => setTimeout(timed, ms));
    const slow = setInterval(timed, SLOW_MS);
    window.addEventListener('online', now);
    const unwatch = subscribeWatch(() => !getWatch().cause && now()); // the "back shortly" watch saw the API again
    return () => {
      quick.forEach(clearTimeout);
      clearInterval(slow);
      window.removeEventListener('online', now);
      unwatch();
    };
  }, [missing, attempt]);
  if (Page) return h(Page, pageProps);
  if (state === 'looking') return h('p', { role: 'status', className: 'mst-empty-text' }, 'Loading page…');
  return h(
    'div',
    { className: 'mst-empty', role: 'status', 'data-mst': 'page-missing' },
    h('p', { className: 'mst-empty-text' }, MISSING_WORDS[state]),
    h(
      'div',
      { className: 'mst-empty-action' },
      h(Button, { variant: 'contained', disabled: busy, onClick: () => attempt(true) }, 'Try again')
    )
  );
}
