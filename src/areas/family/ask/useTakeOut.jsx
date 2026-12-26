// "Take this question out" (follow-up 2, D101): the press on the three dots at a message of hers, and the app's own small window,
// which says what goes and what stays. One that the server doesn't have goes without a word: nothing is lost.
// Area: family

import { useEffect, useRef } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { staysWords } from '../chat/thingWords';
import Ask from '../ui/Ask';
import { useLiveLocation } from '../useDialogParam';
import { wayOut } from './line';

const isAt = (location) => new URLSearchParams(location?.search).has('out');

// The window has a step of its own in the browser's history (?out), so that Back closes it and not the chat. `out` is the
// message's id, which stays out of the address. (Not a ?dialog: a test's page has names of its own for those.)
function useStep() {
  const location = useLocation();
  const live = useLiveLocation();
  const navigate = useNavigate();
  function open(out) {
    const { pathname, search, state } = location;
    const params = new URLSearchParams(search);
    params.set('out', '');
    navigate({ pathname, search: `?${params}` }, { state: { ...state, out } });
  }
  const close = () => void (isAt(live.current) && navigate(-1)); // else Back has closed it meanwhile
  return { isOpen: isAt(location), out: location.state?.out, open, close };
}

// The dots went with their message. The focus goes to the next one's, else into the field, but not where that brings up a
// keyboard: there it's the title.
function focusAfter(later) {
  const box = document.querySelector('.pa-chat') ?? document.querySelector('.pa-in');
  const turns = [...(box?.querySelectorAll('[data-turn]') ?? [])];
  const next = turns.find((turn) => later.includes(turn.dataset.turn) && turn.querySelector('.pa-out:enabled'));
  const isTouch = window.matchMedia('(pointer: coarse)').matches;
  const to = next ? next.querySelector('.pa-out') : box?.querySelector(isTouch ? ':is(h1, h2)[tabindex]' : 'textarea');
  to?.focus({ preventScroll: true });
}

/**
 * `talk` is useTalk()'s, `name` the child's, and `kind` the page's word for what it's about (chat/thingWords.js), '' in a
 * talk from Home: that one goes with its last question, and `onGone()` leaves the page. Gives { outOf(message), question }: the
 * press on its dots, null while it can't go, and the window.
 */
export default function useTakeOut({ messages, takeOut }, { name, kind = '', onGone }) {
  const { isOpen, out, open, close } = useStep();
  const its = isOpen ? messages.find(({ id }) => id === out) : undefined; // the message that the window asks about
  const left = useRef(null); // the one that's going: { id, later, isTalkGone }, `later` the ids of those after it

  async function go(message) {
    const { id } = message;
    const later = messages.slice(messages.findIndex((one) => one.id === id) + 1);
    const goes = { id, later: later.map((one) => one.id) };
    left.current = goes;
    try {
      goes.isTalkGone = await takeOut(message);
    } catch (error) {
      left.current = null;
      throw error;
    }
    close();
  }
  useEffect(() => {
    if (isOpen || !left.current || messages.some(({ id }) => id === left.current.id)) return;
    const { later, isTalkGone } = left.current;
    left.current = null;
    if (isTalkGone) onGone();
    else focusAfter(later);
  }, [isOpen, messages, onGone]);

  function outOf(message) {
    const way = wayOut(message, messages);
    if (!way) return null;
    return () => (way === 'asks' ? open(message.id) : void go(message));
  }
  const question = its ? (
    <Ask open title="Take this question out?" stay="Keep it" go="Take it out" onStay={close} onGo={() => go(its)}>
      The question and its answer go. {kind ? `${staysWords(kind, name)} ` : ''}You can’t get them back.
    </Ask>
  ) : null;
  return { outOf, question };
}
