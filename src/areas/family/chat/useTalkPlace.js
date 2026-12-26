// Where the talk stands in the panel (follow-up 2, "Waiting: nothing jumps"): her newest question goes to the top, when it opens
// and when she sends one, and its answer grows under it.
// Area: family
//
// Until she scrolls, that question stays where it is, whatever comes above or below it; then what she has scrolled to does.

import { useCallback, useLayoutEffect, useRef } from 'react';

// px above the question at the top (chat.css). Under another one, that one's last line and a half stay in sight: so she sees
// that the talk goes on.
const GAP = 18;
const UNDER_ANOTHER = 64;

const turnsIn = (talk) => [...talk.querySelectorAll('[data-turn]')];
const turnIn = (talk, id) => turnsIn(talk).find(({ dataset }) => dataset.turn === id);
const gapOf = (talk, turn) => turn.getBoundingClientRect().top - talk.getBoundingClientRect().top;
const heightOf = (talk) => `${talk.clientHeight}px`;

/** The question at the top just now. */
function atTop(talk) {
  const turns = turnsIn(talk);
  const turn = turns.findLast((one) => gapOf(talk, one) <= UNDER_ANOTHER + 1) ?? turns[0];
  return turn ? { id: turn.dataset.turn, gap: gapOf(talk, turn) } : {};
}

/**
 * `messages` are those that are shown, as line.js gives them, and `at` the one it opens at, or ''. Gives { box, onScroll } for
 * the element that scrolls.
 */
export default function useTalkPlace(messages, at = '') {
  const box = useRef(null);
  const held = useRef({}); // the question that stays where it is: { id, gap }, `gap` px under the box's top
  const own = useRef(0); // where we have scrolled to ourselves
  const known = useRef([]); // the ids at the last look

  const place = useCallback(() => {
    const { current: talk } = box;
    const { id, gap } = held.current;
    const turn = turnIn(talk, id);
    if (turn) talk.scrollTop += gapOf(talk, turn) - gap;
    own.current = talk.scrollTop;
  }, []);

  // The last question is as high as the box, so that it can stand at the top. A keyboard or a longer field makes that lower.
  // What's above may still grow a little, too, as "Listen" comes only then.
  useLayoutEffect(() => {
    const { current: talk } = box;
    const measure = () => {
      talk.style.setProperty('--talk', heightOf(talk));
      place();
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(talk);
    watch.observe(talk.firstElementChild);
    return () => watch.disconnect();
  }, [place]);

  useLayoutEffect(() => {
    const { current: talk } = box;
    const last = messages.at(-1);
    const isNew = known.current.length > 0;
    const isKnown = known.current.includes(last?.id);
    known.current = messages.map(({ id }) => id);
    if (last && !isKnown) {
      const waiting = messages.find(({ state }) => state === 'waiting');
      if (isNew && last.state === 'next' && waiting) {
        // It waits for another one, which stays where it is as long as this one is in sight, too.
        const { bottom } = turnIn(talk, last.id).querySelector('.pa-queue').getBoundingClientRect();
        talk.scrollTop += Math.max(bottom + GAP - talk.getBoundingClientRect().bottom, 0);
        held.current = { id: waiting.id, gap: gapOf(talk, turnIn(talk, waiting.id)) };
      } else if (messages.length > 1) {
        const { id } = isNew ? last : (messages.find((one) => one.id === at) ?? waiting ?? last);
        held.current = { id, gap: id === messages[0].id ? GAP : UNDER_ANOTHER };
      } else {
        talk.scrollTop = 0; // over it stand only the day and the button to what's before
        held.current = { id: last.id, gap: gapOf(talk, turnIn(talk, last.id)) };
      }
    }
    // It was taken out: what was under it has moved up into its place.
    if (!turnIn(talk, held.current.id)) held.current = atTop(talk);
    place();
  }, [messages, at, place]);

  const onScroll = () => {
    const { current: talk } = box;
    if (Math.abs(talk.scrollTop - own.current) < 2) return;
    // The field has just grown, or shrunk as its words went out: that moved the talk, not she, and `measure` puts it back.
    if (talk.style.getPropertyValue('--talk') !== heightOf(talk)) return;
    own.current = talk.scrollTop;
    held.current = atTop(talk);
  };
  return { box, onScroll };
}
