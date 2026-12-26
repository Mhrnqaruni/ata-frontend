// The chat beside a thing (follow-up 2, K9 to K16, K24): every "Ask about …" button of a homework, a quiz, a test, or of what the
// AI made has its press from here, and the page gets the panel that they open.
// Area: family
//
// Her questions live here and not in the panel: so an answer that's on its way goes on while it's closed.

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { preloadNext } from '../../../services/preloadPages';
import { lazyPage } from '../../../services/pageViews';
import { cardFrom } from '../ask/cardRules';
import { EXPLAIN_THIS } from '../ask/talkRules';
import useTalk from '../ask/useTalk';
import { materialsOf } from '../photo/fileWords';
import { closedState, comingOf } from './closedRules';
import useChatAddress, { useAskOnArrival } from './useChatAddress';

const ChatPanel = lazyPage(() => import('./ChatPanel'));
const LEAVES = 200; // ms (chat.css)

const NOTHING = () => null;
const NONE = [];

/**
 * `kind` is the page's word (thingWords.js); `title` what it's about; and `rows` its questions, or its cards, as the server counts
 * them, with what their card needs (cardRules.js, cardFrom). `ownOf(place)` gives what YourWord gets for a question, null where
 * the parent has nothing to say. `of` is the try that these are the answers of, and `isShut`: the child does it again just now, so
 * nothing can be asked. `onScreen` is for a page with one card at a time: its place, or null while there's none. What she types
 * belongs to that card, and the page's one button stands for all of them. Gives
 * - askAbout(place): what a button gets (AskButton.jsx), { onClick, now, count, isNow }, or null. Without a place it's about all.
 *   `now` is closedState()'s, `count` how many answers the chat has, and `isNow`: the question that it's about just now.
 * - askWith(text): the press that asks this about all of it ("See another way to explain it"), { onClick }, or null.
 * - onAway(places): takes the questions that aren't shown on the page, as Segments.jsx tells them.
 * - chat: the panel, for the page's `foot`.
 */
export default function useAskAbout({
  child,
  kind,
  title,
  activity,
  rows = NONE,
  writing = false,
  ownOf = NOTHING,
  of = activity.id,
  isShut = false,
  onScreen,
}) {
  const { isOpen, open, close } = useChatAddress({ of, isShut });
  const own = useMemo(() => materialsOf(activity), [activity]);
  const talk = useTalk({ childId: child.id, about: activity.id, own, onShut: close });
  const opener = useRef(null);
  useEffect(() => {
    return preloadNext([ChatPanel]);
  }, []);

  // Closed, it still glides out.
  const [isThere, setIsThere] = useState(isOpen);
  if (isOpen && !isThere) setIsThere(true);
  useEffect(() => {
    if (isOpen) return undefined;
    const timer = setTimeout(() => setIsThere(false), LEAVES);
    return () => clearTimeout(timer);
  }, [isOpen]);

  // What it's still thinking about when it closes: the button that asked for it says so.
  const [wasOpen, setWasOpen] = useState(isOpen);
  const [left, setLeft] = useState(NONE);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    setLeft(isOpen ? NONE : comingOf(talk.messages));
  }

  // The card is the question as it stands on the page now, also when she asks about it again.
  const cardAt = (place) =>
    place == null ? null : cardFrom(rows[place], place, { kind, writing, files: activity.sourceFiles });
  const ask = (text, place) => talk.ask({ text, asked: cardAt(place) });
  // "See how" on Home is about all of it, and "Show me how" about the first question without an answer.
  function askArrived(text, isGap) {
    const place = isGap ? rows.findIndex(({ state }) => state === 'none') : undefined;
    if (place !== -1) ask(text, place);
  }
  useAskOnArrival(askArrived, isOpen && !talk.isLoading && !talk.isFailed);
  const now = isOpen ? talk.messages.findLast(({ asked }) => asked)?.asked.place : undefined;
  const [away, onAway] = useState('');
  const [at, setAt] = useState(''); // the answer that the chat opens at
  // The white button stands for what she typed, too, and for a question that isn't shown now.
  const isOf = (place, asked) => {
    if (onScreen !== undefined) return true;
    return place === undefined ? !asked || away.split(',').includes(`${asked.place}`) : asked?.place === place;
  };
  function openFrom(event, message = '') {
    opener.current = event.currentTarget;
    setAt(message);
    open();
  }
  const askAbout = (place) => {
    if (isShut) return null;
    const state = closedState(talk.messages.filter(({ id, asked }) => left.includes(id) && isOf(place, asked)));
    return {
      now: state,
      count: talk.answered,
      isNow: place !== undefined && place === now,
      onClick(event) {
        if (place !== undefined && !state) ask(EXPLAIN_THIS, place);
        openFrom(event, state?.id);
      },
    };
  };
  const askWith = (text) =>
    isShut
      ? null
      : {
          onClick(event) {
            ask(text);
            openFrom(event);
          },
        };

  const chat = isThere ? (
    <Suspense fallback={null}>
      <ChatPanel
        about={{ child, kind, title, activity, rows, writing, ownOf, isAtEnd: onScreen === null }}
        {...{ talk, at, opener }}
        onAsk={ask}
        onType={(one) => talk.ask({ ...one, asked: cardAt(onScreen) })}
        isLeaving={!isOpen}
        onClose={close}
      />
    </Suspense>
  ) : null;
  return { askAbout, askWith, onAway, chat };
}
