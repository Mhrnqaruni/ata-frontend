// The "back shortly" dialog (Phase 1.69 SOT-5 item 2; design.md §3.4, §5): over every page while MySmartTeach's API
// can't be reached, or this device is offline. It goes by itself when the API answers: no close, Retry or countdown.
// Area: platform

import { useEffect, useId, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { Box, CircularProgress, Dialog, DialogContent, useMediaQuery } from '@mui/material';
import CloudSyncOutlined from '@mui/icons-material/CloudSyncOutlined';
import WifiOffOutlined from '@mui/icons-material/WifiOffOutlined';
import { ownerToken } from '../../areas/owner/ownerSession';
import { isShared, lookOf } from '../../services/look';
import { WATCH, noteOffline, noteOnline, useServerWatch } from '../../services/serverWatch';

// design.md §5, exactly.
export const BACK_SHORTLY = {
  title: 'MySmartTeach will be back shortly',
  body: "It isn't available right now, usually because it's restarting. This page will carry on by itself when it's back.",
  longWait: 'This is taking longer than usual. You can leave this page open, or come back later.',
  offlineTitle: "You're offline",
  offlineBody: "Check your Wi-Fi or mobile data. This page will carry on by itself when you're back online.",
  signedIn: "You're still signed in.",
  checking: 'Checking again…',
};

// The parents' own words (Phase 1.71, design B12), also on the pages that both sides share. Without internet their page
// stays open and readable, with one line of its own (areas/family/ui/Frame.jsx, SignInPage.jsx): a parent may be reading it.
export const PARENT_WORDS = {
  title: 'We’ll be back in a moment',
  body: 'This page goes on by itself. You don’t have to do anything.',
  longWait: 'This takes longer than usual. You can come back later.',
  signedIn: '',
};

// The pupils' quiz pages have no sign-in, so they never say "You're still signed in." (design.md §4).
const PUPIL_PAGE = /^\/(join|quiz\/join|quiz\/sp\/join)(\/|$)/;

// Whether this page's own sign-in is kept: the owner's on the owner panel, the teacher's or parent's elsewhere.
function signedIn(pathname) {
  if (PUPIL_PAGE.test(pathname)) return false;
  if (pathname === '/owner' || pathname.startsWith('/owner/')) return Boolean(ownerToken());
  try {
    return Boolean(localStorage.getItem('authToken'));
  } catch {
    return false;
  }
}

export default function BackShortly() {
  const { cause, since } = useServerWatch();
  const { pathname } = useLocation();
  const parents = lookOf(pathname) === 'parent' || isShared(pathname);
  const words = parents ? { ...BACK_SHORTLY, ...PARENT_WORDS } : BACK_SHORTLY;
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)', { noSsr: true });
  const titleId = useId();
  const bodyId = useId();
  // The words last shown stay while the dialog fades out. They're kept after a render, never during one: in React 18,
  // setting state as it renders makes the store hook above miss the change back to hidden.
  const [kept, setKept] = useState({ cause: 'down', since: null });
  useEffect(() => {
    if (cause) setKept({ cause, since });
  }, [cause, since]);
  const shown = cause ? { cause, since } : kept;
  const long = useLongWait(shown.cause === 'down' ? shown.since : null);
  useEffect(() => {
    window.addEventListener('offline', noteOffline);
    window.addEventListener('online', noteOnline);
    return () => {
      window.removeEventListener('offline', noteOffline);
      window.removeEventListener('online', noteOnline);
    };
  }, []);
  const offline = shown.cause === 'offline';
  return (
    <Dialog
      open={cause !== null && !(parents && cause === 'offline')}
      maxWidth="xs"
      fullWidth
      disableEscapeKeyDown
      transitionDuration={reduced ? 0 : undefined}
      aria-labelledby={titleId}
      aria-describedby={bodyId}
      data-mst="back-shortly"
      data-cause={shown.cause}
    >
      <DialogContent
        sx={{
          display: 'grid',
          justifyItems: 'center',
          textAlign: 'center',
          py: 4,
          // The body, the long-wait line and the signed-in line read as three paragraphs (the Designer, 16:27).
          '& .mst-empty-text + .mst-empty-text': { mt: '12px' },
        }}
      >
        <span aria-hidden="true" className="mst-empty-icon">
          {offline ? <WifiOffOutlined /> : <CloudSyncOutlined />}
        </span>
        <h2 id={titleId} className="mst-empty-title" style={{ textWrap: 'balance' }}>
          {offline ? words.offlineTitle : words.title}
        </h2>
        <p id={bodyId} className="mst-empty-text">
          {offline ? words.offlineBody : words.body}
        </p>
        {long && !offline ? <p className="mst-empty-text">{words.longWait}</p> : null}
        {words.signedIn && signedIn(pathname) ? <p className="mst-empty-text">{words.signedIn}</p> : null}
        <Box
          data-mst="back-shortly-status"
          sx={{
            display: 'flex',
            alignItems: 'center',
            gap: 1,
            mt: 3,
            fontSize: 14,
            lineHeight: '20px',
            color: 'var(--mst-ink-2)',
          }}
        >
          <CircularProgress size={16} aria-hidden="true" />
          {words.checking}
        </Box>
      </DialogContent>
    </Dialog>
  );
}

// True once the dialog has said "back shortly" for 3 minutes: the long-wait line (design.md §5). since: null while
// hidden or offline, which has no long-wait line.
function useLongWait(since) {
  const [long, setLong] = useState(false);
  useEffect(() => {
    setLong(false);
    if (since == null) return undefined;
    const timer = setTimeout(() => setLong(true), Math.max(0, since + WATCH.longWaitMs - Date.now()));
    return () => clearTimeout(timer);
  }, [since]);
  return long;
}
