// Keeps the Assistant page at its newest message while an answer streams, and once more as it ends (Phase 1.64,
// D41), unless the teacher has scrolled up. It follows the window, which scrolls the whole page since Phase 1.63.
// Area: chat

import { useEffect, useRef } from 'react';

/** How far above the bottom the reader may be and still count as at the bottom, in px (today's rule). */
export const NEAR_BOTTOM_PX = 100;

/** True when the reader is more than `threshold` px above the bottom of what scrolls. */
export function isScrolledUp({ scrollTop, scrollHeight, clientHeight }, threshold = NEAR_BOTTOM_PX) {
  return scrollHeight - scrollTop - clientHeight > threshold;
}

/**
 * The "scrolled up" flag after a scroll event, from the flag before it and the previous scrollTop. Only a move up,
 * away from the bottom, sets it, so the page's own smooth scroll down to a long new part never does; being back near
 * the bottom clears it.
 */
export function scrolledUpAfter(wasUp, scroll, lastTop) {
  if (!isScrolledUp(scroll)) return false;
  return wasUp || scroll.scrollTop < lastTop;
}

/**
 * What to do after the messages change:
 * - 'reset' when the list changed length and isn't empty (a new message, or another chat opened): go to the newest
 *   message and forget an earlier scroll up;
 * - 'follow' while the assistant thinks or answers and the reader is at the bottom;
 * - 'stay' otherwise. An emptied list (a new chat) stays where the page put it, at the top.
 */
export function nextScroll({ count, lastCount, busy, scrolledUp }) {
  if (count !== lastCount && count > 0) return 'reset';
  return busy && !scrolledUp ? 'follow' : 'stay';
}

/**
 * One step of the follow rule, from what the last step saw, { count, busy } (Phase 1.64, D41). While the assistant
 * thinks or answers the page follows, and it follows once more on the render where the answer ends: that render shows
 * the finished answer, which can be much taller than the streamed words, and on a phone the page stopped short of its
 * end. A reader who scrolled up is never moved.
 */
export function followStep(last, { count, busy, scrolledUp }) {
  const ending = last.busy && !busy;
  return {
    step: nextScroll({ count, lastCount: last.count, busy: busy || ending, scrolledUp }),
    last: { count, busy },
  };
}

// The document's scroll, as isScrolledUp reads it.
const windowScroll = () => ({
  scrollTop: window.scrollY,
  scrollHeight: document.documentElement.scrollHeight,
  clientHeight: window.innerHeight,
});

const toBottom = () => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });

/** Follows the newest of `messages` in the window's scroll; `busy` is true while the assistant thinks or answers. */
export default function useStickToBottom(messages, busy) {
  const scrolledUp = useRef(false);
  const last = useRef({ count: 0, busy: false });

  useEffect(() => {
    let lastTop = window.scrollY;
    const handleScroll = () => {
      const scroll = windowScroll();
      scrolledUp.current = scrolledUpAfter(scrolledUp.current, scroll, lastTop);
      lastTop = scroll.scrollTop;
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  useEffect(() => {
    const next = followStep(last.current, { count: messages.length, busy, scrolledUp: scrolledUp.current });
    last.current = next.last;
    if (next.step === 'reset') scrolledUp.current = false;
    if (next.step !== 'stay') toBottom();
  }, [messages, busy]);
}
