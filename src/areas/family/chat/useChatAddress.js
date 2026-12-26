// The chat beside a result has a step of its own in the browser's history (?chat), as a small window has (useDialogParam.js):
// Back closes it, on a phone too, and a reload brings it back. The page beside it keeps its place meanwhile.
// Area: family

import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useLiveLocation } from '../useDialogParam';

const isAt = (location) => new URLSearchParams(location?.search).has('chat');

// Whether the browser puts this step of its history back to where it was left.
const restore = (how) => {
  window.history.scrollRestoration = how;
};

/** A question that came from Home with the page is asked with `ask(text, isGap)`, once, as soon as the page `isReady`. */
export function useAskOnArrival(ask, isReady) {
  const location = useLocation();
  const navigate = useNavigate();
  const now = useRef(null);
  now.current = ask;
  const asked = useRef('');
  useEffect(() => {
    const { ask: text, isGap, ...state } = location.state ?? {};
    if (!text || !isReady || asked.current === location.key) return;
    asked.current = location.key;
    navigate({ pathname: location.pathname, search: location.search }, { replace: true, state });
    now.current(text, isGap);
  }, [location, navigate, isReady]);
}

/**
 * `of` is the try that the chat stands beside: once there's a newer one, the step to it doesn't open it any more. `isShut`: it
 * can't be open now. A step like that goes out of the history, so that Back is never a dead press: a page that has no chat, but
 * may have one behind it, gives `isShut` alone. Gives { isOpen, open(), close() }.
 */
export default function useChatAddress({ of, isShut }) {
  const location = useLocation();
  const live = useLiveLocation();
  const navigate = useNavigate();
  const isHere = isAt(location);
  const isOpen = isHere && !isShut && (!of || (location.state?.chat ?? of) === of);

  // The page was never left: she may have scrolled it beside the chat. So it isn't put back when the chat closes, only when
  // she comes from another page.
  useEffect(() => {
    if (isOpen) return undefined;
    const timer = setTimeout(() => restore('auto'), 100);
    return () => clearTimeout(timer);
  }, [isOpen]);

  function open() {
    if (isOpen) return;
    const { pathname, search, state } = location;
    const params = new URLSearchParams(search);
    params.set('chat', '');
    // The page's arrow goes back to its list, which lies one step further down now (Frame.jsx).
    const below = state?.listBelow && { listBelow: Number(state.listBelow) + 1 };
    restore('manual');
    navigate({ pathname, search: `?${params}` }, { state: { ...state, chat: of, ...below } });
    restore('auto');
  }

  function close() {
    if (!isAt(live.current)) return; // closed meanwhile, or the page has gone
    const { pathname, search, state } = live.current;
    if (state?.chat) return navigate(-1);
    const params = new URLSearchParams(search); // it came with the address
    params.delete('chat');
    navigate({ pathname, search: `${params}` }, { replace: true, state });
  }

  const leave = useRef(null);
  leave.current = close;
  useEffect(() => {
    if (isHere && !isOpen) leave.current();
  }, [isHere, isOpen]);

  return { isOpen, open, close };
}
