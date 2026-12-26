// "No internet just now. We'll try again when it's back." (Phase 1.71, design A12): and so the page does.
// Area: identity

import { useEffect, useRef } from 'react';

/** Calls `retry()` once when the internet comes back, as long as `waiting`. */
export default function useRetryOnline(waiting, retry) {
  const latest = useRef(retry);
  useEffect(() => {
    latest.current = retry;
  });
  useEffect(() => {
    if (!waiting) return undefined;
    const back = () => latest.current();
    window.addEventListener('online', back, { once: true });
    return () => window.removeEventListener('online', back);
  }, [waiting]);
}
