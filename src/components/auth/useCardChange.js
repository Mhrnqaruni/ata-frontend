// The glass card of the way in stays while its pages change (design K3 of Phase 1.71's second follow-up): only its words
// change, and its lower edge glides to where the new page ends. The new page can be used at once.
// Area: identity

import { useCallback, useLayoutEffect, useRef, useState } from 'react';

const SOFT = 'cubic-bezier(.2, .75, .25, 1)'; // quick away, soft landing
const WORDS = [
  { opacity: 0, transform: 'translateY(6px)' },
  { opacity: 1, transform: 'none' },
];

/** The new page's words come up, and the card goes from `before`, its height so far, to its own. Gives back that glide. */
function change(card, before) {
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  for (const part of card.children) {
    if (calm) part.animate([{ opacity: 0 }, { opacity: 1 }], 150);
    else part.animate(WORDS, { duration: 280, delay: 60, fill: 'backwards', easing: 'ease-out' });
  }
  const after = card.offsetHeight;
  if (calm || after === before) return null;
  card.dataset.changes = ''; // a page longer than the card is so far doesn't hang out of it (auth.css)
  const glide = card.animate([{ height: `${before}px` }, { height: `${after}px` }], { duration: 380, easing: SOFT });
  glide.onfinish = () => delete card.dataset.changes;
  return glide;
}

/** { card, page, say }: the glass card's ref, what the open page says of itself (AuthCard.jsx), and how it says it. */
export default function useCardChange() {
  const card = useRef(null);
  const before = useRef(0); // the card's height when the last page left it, also in the middle of a change
  const glide = useRef(null);
  const [page, setPage] = useState(null);

  const say = useCallback((next) => {
    if (next) return setPage(next);
    const box = card.current;
    if (!box?.animate) return; // the frame itself goes, or a browser too old to move: then the pages simply change
    // The old page still stands there: React takes a page's effects back before its elements.
    before.current = box.offsetHeight;
    box.style.minHeight = `${before.current}px`; // the card keeps its length until the next page stands
  }, []);

  useLayoutEffect(() => {
    const box = card.current;
    if (!page || !before.current) return; // the first page simply stands there
    glide.current?.cancel();
    delete box.dataset.changes;
    box.style.minHeight = '';
    glide.current = change(box, before.current);
  }, [page]);

  return { card, page, say };
}
