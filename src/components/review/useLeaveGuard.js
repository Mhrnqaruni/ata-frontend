// The one guard for work that leaving the page would lose: a review page's unsaved changes (SOT-6) and files chosen but not
// sent (Phase 1.73). The browser asks before a reload or close, the app before every way out (services/leaving.js).
// Area: platform

import { useEffect } from 'react';
import { askFirst, confirmLeave, setGuard } from '../../services/leaving';
import { REVIEW } from './words';

// count: the cards with a change that isn't saved, or the files that aren't sent; backLabel: the header Back button's
// label, which it also catches. words(count) is the question. sending: it's on its way, which goes on while the teacher
// is elsewhere in the app, so only closing the tab still asks.
export default function useLeaveGuard(count, backLabel, { words = REVIEW.leave, sending = false } = {}) {
  useEffect(() => {
    if (!count) return undefined;
    const unload = (event) => askFirst(event); // the page's own, so taking it away leaves the others' there
    window.addEventListener('beforeunload', unload);
    return () => window.removeEventListener('beforeunload', unload);
  }, [count]);
  useEffect(() => {
    if (!count || sending) return undefined;
    setGuard({
      path: window.location.pathname,
      entry: window.history.state?.idx,
      ask: () => window.confirm(words(count)),
    });
    const leave = (event) => {
      const anchor = event.target.closest?.('a[href]');
      const back = backLabel ? event.target.closest?.(`button[aria-label="${backLabel}"]`) : null;
      const away = anchor && anchor.origin === window.location.origin && anchor.pathname !== window.location.pathname;
      if ((away || back) && !confirmLeave()) {
        event.preventDefault();
        event.stopPropagation();
      }
    };
    document.addEventListener('click', leave, true);
    return () => {
      setGuard(null);
      document.removeEventListener('click', leave, true);
    };
  }, [count, sending, backLabel, words]);
}
