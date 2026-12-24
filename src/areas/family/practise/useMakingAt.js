// useMaking() for a page with more than one button: it knows which one was pressed, so that "One moment…" and the words
// for what went wrong stand at that one.
// Area: family

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../../hooks/useAuth';
import { sessionGeneration } from '../../../services/queryCache';
import { familyKeys } from '../familyApi';
import { CHAPTER_GONE } from '../library/libraryRules';
import { useMaking, wish } from '../making';
import { cardWords } from '../photo/addRules';
import { useFamily } from '../useFamily';

/** The server's words for a chapter that has left the list are ours already. */
const wordsFor = (error) => (error?.response?.data?.detail === CHAPTER_GONE ? CHAPTER_GONE : cardWords(error));

/** What it's about, for wish(): her chapters and files, and her words say which part of them; without files the words
 *  are the topic. */
async function about({ text, files, chapters }) {
  const materialIds = await files.ids();
  const ids = chapters.map(({ key }) => key);
  return materialIds.length ? { materialIds, focus: text, chapters: ids } : { topic: text, chapters: ids };
}

/**
 * `start(button, what, card)` sends wish(what), about what's in the `card` (useCard.js) when there is one; `at(button)` is
 * that button's { busy, problem }; `busy`: any of them; `gone`: her chapters as sent, when one of them isn't in the lists
 * any more (the words for it stand under them, not at the button).
 */
export default function useMakingAt() {
  const { make, busy, problem } = useMaking(wordsFor);
  const { child } = useFamily();
  const userId = useAuth().user?.id;
  const queryClient = useQueryClient();
  const [pressed, setPressed] = useState('');
  const [sent, setSent] = useState(null);
  const gone = problem === CHAPTER_GONE ? sent : null;
  return {
    busy,
    gone,
    at: (button) => (button === pressed ? { busy, problem: gone ? '' : problem } : { busy: false, problem: '' }),
    start(button, what, card) {
      if (busy) return;
      setPressed(button);
      const chapters = card?.chapters.length ? card.chapters : null;
      setSent(chapters);
      // "Books" opens where she was last, so after this it's read again.
      if (chapters || what.chapters?.length)
        queryClient.removeQueries({ queryKey: familyKeys.library(sessionGeneration(), userId, child.id) });
      void make(card ? async () => wish({ ...what, ...(await about(card)) }) : wish(what));
    },
  };
}
