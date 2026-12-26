// The state of the page "What does Mia study?" (follow-up, design C11): in Settings and right after a child was added.
// Area: family

import { useState } from 'react';
import { addSubject, chosenSubjects, listsFor, MOST, openedWith, tickSubject } from './subjectRules';

/** `child`: as it is when the page opens. */
export default function useSubjects(child) {
  const [lists] = useState(() => listsFor(child.gradeLevel));
  const [opened] = useState(() => openedWith(child.subjects, lists));
  const [page, setPage] = useState(opened);
  const [isNew] = useState(() => child.subjects == null);
  const chosen = chosenSubjects(page, lists);
  return {
    lists,
    opened,
    page,
    chosen,
    changed: page.typed.trim() !== '' || chosen.join('\n') !== chosenSubjects(opened, lists).join('\n'),
    lead:
      isNew && lists.ticked.length
        ? 'We ticked what nearly everybody studies. Please tick the rest.'
        : 'Then you find the right topics faster.',
    tooMany: chosen.length > MOST ? `You can tick ${MOST} at most. Take one away first.` : '',
    tick: (name) => setPage((now) => tickSubject(now, name)),
    type: (typed) => setPage((now) => ({ ...now, typed })),
    add: () => setPage((now) => addSubject(now, now.typed, lists)),
  };
}
