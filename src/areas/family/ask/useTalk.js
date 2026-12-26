// A talk with the AI (Phase 1.71, design B4, B12; follow-up 2, K14): it's read again while an answer is being made, and her
// questions go out one at a time, in her order (line.js). What she's writing is useField.js's.
// Area: family

import { useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../../hooks/useAuth';
import { queryClient, sessionGeneration } from '../../../services/queryCache';
import { familyApi, familyKeys } from '../familyApi';
import { isRunning } from '../familyWords';
import { useFamily } from '../useFamily';
import { keep, kept } from './draft';
import { filesFor, isAgain, isLate, joined, messagesOf, nextOf, settled, turnsOf } from './line';
import { WITH_A_PHOTO, isShut, sendProblem, stillAnswering } from './talkRules';
import { deliver } from './talkSender';
import useKept from './useKept';

const LOOK_AGAIN = 1000; // ms between two looks while an answer is being made
const NONE = [];

const pause = (ms) => new Promise((done) => setTimeout(done, ms));

/**
 * `about` is the id of a homework, a quiz or a test, which has one talk, and `own` are its photos. Else it's a talk from Home:
 * `chatId`, or '' for a new one, whose questions are kept under the name `draft` (draftOf), and `onMade(id)` is told when the
 * first of them has made it. `onShut()`: nothing can be asked now (isShut).
 */
export default function useTalk({ childId, about = '', own = NONE, chatId = '', draft = '', onMade, onShut }) {
  const { announce } = useFamily();
  const userId = useAuth().user?.id;
  const generation = sessionGeneration();
  const keyOf = (id) =>
    about
      ? familyKeys.thingTalk(generation, userId, childId, about)
      : familyKeys.conversation(generation, userId, childId, id || 'new');
  const read = (id, config) =>
    about ? familyApi.thingTalk(childId, about, config) : familyApi.chat(childId, id, config);
  const isThere = Boolean(about || chatId);
  const query = useQuery({
    queryKey: keyOf(chatId),
    queryFn: ({ signal }) => read(chatId, { signal }),
    enabled: isThere,
    refetchOnMount: 'always',
    refetchInterval: ({ state }) =>
      state.data?.turns.some(({ activity }) => isRunning(activity)) ? LOOK_AGAIN : false,
  });

  const draftKey = `mst.family.draft.${userId}.${childId}.${about ? `chat.${about}` : `ask.${chatId || draft}`}`;
  const lineKey = `${draftKey}.line`;
  const [before] = useState(() => kept(lineKey));
  const [line, setLine] = useState(before.line ?? NONE);
  const [late, setLate] = useState(NONE);
  const talkId = useRef(before.talkId ?? crypto.randomUUID()); // a new talk is made under it, also at a second try
  useKept(lineKey, line.length || late.length ? { line: [...late, ...line], talkId: talkId.current } : null);

  const [older, setOlder] = useState({ turns: NONE, next: undefined, problem: '' });
  const turns = useMemo(() => turnsOf(older.turns, query.data?.turns ?? NONE), [older.turns, query.data]);
  useEffect(() => {
    setLine((now) => settled(now, turns));
  }, [turns]);

  // After a reload the line goes on, once the talk is here. What has waited for an hour is for the field instead.
  const [isBack, setIsBack] = useState(line.length > 0);
  useEffect(() => {
    if (!isBack || (isThere && !query.data)) return;
    const isOld = (one) => isLate(one, turns, Date.now());
    setIsBack(false);
    setLate(line.filter(isOld));
    setLine((now) => now.filter((one) => !isOld(one)));
  }, [isBack, isThere, query.data, line, turns]);
  const messages = useMemo(() => messagesOf(turns, isBack ? NONE : line, own), [turns, isBack, line, own]);

  // For a screen reader, wherever she is on the page by then.
  const waitsFor = messages.find(({ state }) => state === 'waiting')?.id;
  const waited = useRef(waitsFor);
  useEffect(() => {
    const isHere = messages.some(({ id, state }) => id === waited.current && state === 'answer');
    waited.current = waitsFor;
    if (isHere) announce('The answer is here.');
  }, [messages, waitsFor, announce]);

  const isLeft = useRef(false);
  useEffect(() => {
    isLeft.current = false;
    return () => {
      isLeft.current = true;
    };
  }, []);

  /** Makes the talk, or finds the one that's there, and gives its id. The microphone needs one, too. */
  async function open() {
    const id = chatId || query.data?.id;
    if (id) return id;
    const made = await familyApi.newChat(childId, talkId.current, about);
    return made?.id ?? talkId.current;
  }

  // Sends one question, and shows it in the talk; until it's there it stays in the line. Gives whether that made the talk.
  const send = useRef(null);
  send.current = async (one) => {
    try {
      const id = await deliver(about ? one : { ...one, materialIds: filesFor(one, turns) }, query.data, {
        open,
        read,
        send: (its, payload) => familyApi.sendMessage(childId, its, about ? { ...payload, about } : payload),
      });
      const talk = await queryClient.fetchQuery({ queryKey: keyOf(id), queryFn: () => read(id), staleTime: 0 });
      if (isLeft.current) {
        const left = kept(lineKey);
        const rest = settled(left.line ?? NONE, talk.turns);
        keep(lineKey, rest.length ? { ...left, line: rest } : null);
      } else if (!isThere) {
        onMade(id);
        return true;
      }
    } catch (error) {
      if (stillAnswering(error)) {
        await pause(LOOK_AGAIN);
        await query.refetch();
      } else if (isShut(error)) {
        setLine((now) => now.filter(({ id }) => id !== one.id));
        onShut?.();
        // The page doesn't know yet that the test is being done again, on another phone. Read anew, it says so itself.
        void queryClient.invalidateQueries({ queryKey: familyKeys.child(generation, userId, childId) });
      } else setLine((now) => now.map((it) => (it.id === one.id ? { ...it, problem: sendProblem(error) } : it)));
    }
    return false;
  };
  const next = isBack ? undefined : nextOf(line, turns);
  const isSending = useRef(false);
  const [round, goOn] = useReducer((count) => count + 1, 0);
  useEffect(() => {
    if (!next || isSending.current) return;
    isSending.current = true;
    void send.current(next).then((isMade) => {
      isSending.current = false;
      if (!isMade) goOn();
    });
  }, [next, round]);

  /**
   * Puts a question at the end of the line, and gives its id: { text, materialIds, asked }. `asked` is the card of the question
   * it's about. The same one pressed twice in a row is the one that's there, and one that didn't get through goes out again.
   */
  function ask({ text, materialIds = NONE, asked = null }) {
    const words = text.trim() || (materialIds.length ? WITH_A_PHOTO : '');
    if (!words) return '';
    const question = { id: crypto.randomUUID(), text: words, materialIds, asked, at: Date.now() };
    const last = messages.at(-1);
    if (isAgain(last, question)) return last.id;
    const longer = joined(line, question);
    setLine(longer);
    return longer.at(-1).id;
  }

  const nextBefore = older.next === undefined ? query.data?.nextBefore : older.next;
  const hasOlder = nextBefore != null;

  /**
   * Takes one of the `messages` out, with its answer. It throws when that doesn't work; then it's still there. Gives whether
   * the talk has gone with it, as one from Home does with its last question.
   */
  async function takeOut({ id, tries }) {
    const isGone = Boolean(chatId) && tries.length > 0 && messages.length === 1 && !hasOlder;
    for (const its of tries) {
      try {
        await familyApi.takeOutMessage(childId, its);
      } catch (error) {
        if (error?.response?.status !== 404) {
          void query.refetch(); // somebody asks on another phone just now: that shows it
          throw error;
        } // else it has gone already, on another phone
      }
    }
    const without = (all) => all.filter((turn) => !tries.includes(turn.id));
    setLine((now) => settled(without(now.filter((one) => one.id !== id)), turns));
    setOlder((now) => ({ ...now, turns: without(now.turns) }));
    queryClient.setQueryData(keyOf(chatId), (data) => data && { ...data, turns: without(data.turns) });
    if (isThere && !isGone) void query.refetch(); // for the number of answers
    return isGone;
  }

  async function loadOlder() {
    try {
      const page = await read(chatId, { params: { before: nextBefore } });
      setOlder((now) => ({ turns: [...page.turns, ...now.turns], next: page.nextBefore, problem: '' }));
    } catch (error) {
      setOlder((now) => ({ ...now, problem: sendProblem(error) }));
    }
  }

  return {
    talk: query.data, // as the server has it; nothing before the first question
    draftKey,
    messages,
    answered: query.data?.answered ?? 0, // how many of her questions have an answer
    isLoading: isThere && query.isPending,
    isFailed: query.isError && !query.data,
    error: query.error,
    reload: query.refetch,
    hasOlder,
    olderProblem: older.problem,
    loadOlder,
    open,
    ask,
    retry: ({ text, photos, asked }) => ask({ text, materialIds: photos, asked }),
    takeOut,
    late,
    dropLate: () => setLate(NONE),
  };
}
