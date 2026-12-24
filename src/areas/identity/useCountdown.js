// The seconds until a new code may be sent (Phase 1.71, design A6), counted from the moment the last one was sent, so a
// reload doesn't start them again.
// Area: identity

import { useEffect, useState } from 'react';

/** Whole seconds left of `seconds` after `since` (milliseconds), once a second until 0. */
export default function useCountdown(since, seconds) {
  const end = (since ?? 0) + (seconds ?? 0) * 1000;
  const [now, setNow] = useState(Date.now);
  const left = Math.max(0, Math.ceil((end - now) / 1000));
  const over = left === 0;
  useEffect(() => {
    setNow(Date.now());
    if (over) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [end, over]);
  return left;
}
