// The card of "Practise" (follow-up, design C6, C8, C12): her words, choices, chapters and files. It's kept in memory by
// the page's place in the browser's history, so all of it is there again after "Back"; after a reload it's empty.
// Area: family

import { useCallback, useEffect, useState, useSyncExternalStore } from 'react';
import { useLocation } from 'react-router-dom';
import fileList from '../photo/fileList';
import { held } from '../photo/inHand';
import { cutFor, sendFor } from '../photo/sendFile';
import { QUIZ_START, testStart } from './choiceRules';

const MOST_KEPT = 20; // more than anybody goes back through
const kept = new Map();

/**
 * A new card. Another page can put something into it (D60, D63) by opening "Practise" with the state { text, materialIds,
 * photos, chapters }: a topic, the ids of what's saved, hold() of this device's own files (photo/inHand.js), and chapters
 * as the card keeps them (library chosenFrom).
 */
function begin(child, { text = '', materialIds = [], photos, chapters = [] } = {}) {
  const files = fileList({ send: sendFor(child.id), cut: cutFor(child.id) });
  files.addSaved(materialIds);
  files.add(held(photos));
  // `quiz` and `test`: what she picked of a quiz's choices, and of a test's; `chapters`: her ticks on "Books"
  return { text, quiz: QUIZ_START, test: testStart(child.gradeLevel), chapters, files };
}

/**
 * { text, quiz, test, chapters, files, rows, change, toOther }: `change({ text })` changes a part, also when the page is
 * left in the same press; `files` is the list (fileList.js) and `rows` what's in it now; a link with the state `toOther`
 * opens another page with the same card.
 */
export default function useCard(child) {
  const { key, state } = useLocation();
  const place = state?.card ?? key; // a page opened with `toOther` has the card of the page before it
  const [card, setCard] = useState(() => kept.get(place) ?? begin(child, state ?? {}));
  useEffect(() => {
    kept.delete(place);
    kept.set(place, card);
    if (kept.size > MOST_KEPT) kept.delete(kept.keys().next().value);
  }, [place, card]);
  const rows = useSyncExternalStore(card.files.subscribe, card.files.rows);
  const change = useCallback(
    (part) => {
      if (kept.has(place)) kept.set(place, { ...kept.get(place), ...part });
      setCard((before) => ({ ...before, ...part }));
    },
    [place]
  );
  return { ...card, rows, change, toOther: { card: place, listBelow: true } };
}
