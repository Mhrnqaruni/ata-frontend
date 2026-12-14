// The invitation's address in an empty email field (Phase 1.66, SOT-4.2; design §3.3, §3.4): filled in once, when the
// preview names it, and only if the field is still empty then, so what the person typed or a kept sign-up stays.
// Area: organizations

import { useEffect, useRef } from 'react';

/** Calls `fill(address)` once: the first time `address` is known, and only if `current` is empty then. */
export default function useInvitedEmail(address, current, fill) {
  const done = useRef(false);
  useEffect(() => {
    if (!address || done.current) return;
    done.current = true;
    if (!String(current ?? '').trim()) fill(address);
  }, [address, current, fill]);
}
