// Whether the sign-in pages may email (Phase 1.65, SOT-4.5, design.md §3.7): asked once a page, and false while it loads
// or if it fails, so sign-up, Forgot password and the new-password page stay exactly as before until the server says yes.
// Area: identity

import { useCallback, useEffect, useState } from 'react';
import authService from '../../services/authService';

/** { on, loaded, refresh }: `loaded` once the server answered; `refresh()` asks again and gives the new answer. */
export default function useAccountEmails() {
  const [answer, setAnswer] = useState({ on: false, loaded: false });
  useEffect(() => {
    let live = true;
    authService.options().then(({ accountEmails }) => {
      if (live) setAnswer({ on: accountEmails, loaded: true });
    });
    return () => {
      live = false;
    };
  }, []);
  const refresh = useCallback(async () => {
    const { accountEmails } = await authService.options();
    setAnswer({ on: accountEmails, loaded: true });
    return accountEmails;
  }, []);
  return { ...answer, refresh };
}
