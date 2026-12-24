// A talk with the AI about one child (Phase 1.71, design B4, B12): read again while an answer is on its way. The words and
// files of a question stay in the field, or come back into it, until the server has them (talkSender.js sends them).
// Area: family

import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../../../hooks/useAuth';
import { queryClient, sessionGeneration } from '../../../services/queryCache';
import { familyApi, familyKeys } from '../familyApi';
import { isRunning } from '../familyWords';
import { filesOf, load, save } from './draft';
import { talkSender } from './talkSender';
import usePhoto from './usePhoto';
import { STILL_ANSWERING, WITH_A_PHOTO, sendProblem } from './talkRules';

/**
 * `chatId` is '' for a new talk, whose field is kept under the name `draft` (draftOf); `onMade(id)` is told when the first
 * question has made it.
 */
export default function useTalk(childId, chatId, draft, onMade) {
  const userId = useAuth().user?.id;
  const generation = sessionGeneration();
  const keyFor = (id) => familyKeys.conversation(generation, userId, childId, id);
  const draftKey = (id) => `mst.family.draft.${userId}.${childId}.ask.${id || draft}`;

  const query = useQuery({
    queryKey: keyFor(chatId || 'new'),
    queryFn: ({ signal }) => familyApi.chat(childId, chatId, { signal }),
    enabled: Boolean(chatId),
    refetchOnMount: 'always',
    refetchInterval: (state) => (state.state.data?.turns.some((turn) => isRunning(turn.activity)) ? 1000 : false),
  });

  const [kept] = useState(() => load(draftKey(chatId)));
  const [sender] = useState(() => talkSender({ api: familyApi, childId, pending: kept.pending }));
  const [text, setText] = useState(() => kept.text || kept.pending?.payload.text || '');
  const [busy, setBusy] = useState('');
  const [problem, setProblem] = useState('');
  const [outgoing, setOutgoing] = useState(null);
  const [older, setOlder] = useState({ turns: [], next: undefined });
  const photo = usePhoto(childId, filesOf(kept));
  const inFlight = useRef(false);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const files = photo.attached?.state === 'ready' ? photo.attached.ids : [];
  useEffect(() => {
    save(draftKey(chatId), { text, files, pending: sender.pending() });
  });

  // A question that's on its way or in the talk already is gone from the field, with its files.
  function takeOut(words, ids) {
    setText((now) => (now.trim() === words.trim() ? '' : now));
    if (photo.attached?.ids.join() === ids.join()) photo.clear();
  }

  // After a reload: the talk may hold the question that waits here.
  const turns = [...older.turns, ...(query.data?.turns || [])];
  const waits = sender.pending();
  const arrived = Boolean(waits) && turns.some((turn) => turn.id === waits.id);
  const dropArrived = useRef(null);
  dropArrived.current = () => {
    takeOut(waits.payload.text, filesOf({ pending: waits }));
    sender.arrived();
  };
  useEffect(() => {
    if (arrived) dropArrived.current();
  }, [arrived]);

  async function showTalk(id) {
    try {
      await queryClient.fetchQuery({ queryKey: keyFor(id), queryFn: () => familyApi.chat(childId, id), staleTime: 0 });
    } catch {
      /* The page reads it again by itself. */
    }
  }

  /**
   * `kind`: 'send' is the field's own, 'arrive' came with the address; both keep their words when it doesn't work.
   * 'example', 'again' and 'retry' are presses on the page, and leave the field alone.
   */
  async function send({ text: words, materialIds = [], detail = 'brief', targetMessageId = null, kind = 'send' }) {
    const said = words.trim() || (materialIds.length ? WITH_A_PHOTO : '');
    if (!said || inFlight.current) return;
    const keeps = kind === 'send' || kind === 'arrive';
    const giveBack = () => {
      setText((now) => now || words);
      photo.keep(materialIds);
    };
    if (turns.some((turn) => isRunning(turn.activity))) {
      setProblem(STILL_ANSWERING);
      if (keeps) giveBack();
      return;
    }
    inFlight.current = true;
    const question = { chatId, text: said, materialIds, detail, targetMessageId };
    const { id, sent } = sender.ask(question, (pending) => save(draftKey(chatId), { pending }));
    setBusy(kind);
    setProblem('');
    setOutgoing({ id, text: said, photos: materialIds });
    if (keeps) takeOut(words, materialIds);
    try {
      const talkId = await sent;
      await showTalk(talkId);
      inFlight.current = false;
      if (!alive.current) return save(draftKey(chatId), null);
      setBusy('');
      setOutgoing(null);
      if (!chatId) {
        save(draftKey(''), null);
        onMade(talkId);
      }
    } catch (error) {
      inFlight.current = false;
      if (!alive.current) return;
      setBusy('');
      setOutgoing(null);
      setProblem(sendProblem(error));
      if (keeps) giveBack();
    }
  }

  const next = older.next === undefined ? query.data?.nextBefore : older.next;
  async function loadOlder() {
    try {
      const page = await familyApi.chat(childId, chatId, { params: { before: next } });
      if (alive.current) setOlder((now) => ({ turns: [...page.turns, ...now.turns], next: page.nextBefore }));
    } catch (error) {
      setProblem(sendProblem(error));
    }
  }

  return {
    talk: query.data,
    turns,
    loading: Boolean(chatId) && query.isPending,
    failed: query.isError && !query.data,
    error: query.error,
    reload: query.refetch,
    hasOlder: next != null,
    loadOlder,
    text,
    setText,
    busy,
    problem,
    setProblem,
    outgoing,
    photo,
    send,
    newTalkId: async () => chatId || sender.begin(),
  };
}
