// What she's writing in a talk, with its photo (Phase 1.71, design B4, B12), kept in the tab. A hook of its own, so that a
// letter draws only the field anew and not the page beside it.
// Area: family

import { useEffect, useState } from 'react';
import { kept } from './draft';
import { inField } from './line';
import useKept from './useKept';
import usePhoto from './usePhoto';

/** `talk` is useTalk()'s. Gives the props of WriteBar. */
export default function useField(childId, { draftKey, ask, open, late, dropLate }) {
  const [before] = useState(() => kept(draftKey));
  // One that didn't get through before 26 December 2026 lies there as `pending`.
  const [text, setText] = useState(before.text || before.pending?.payload?.text || '');
  const [problem, setProblem] = useState('');
  const photo = usePhoto(childId, before.files);
  const files = photo.attached?.state === 'ready' ? photo.attached.ids : [];
  useKept(draftKey, text || files.length ? { text, files } : null);

  const { keep } = photo;
  useEffect(() => {
    if (!late.length) return;
    setText((now) => now || late.map(inField).join('\n'));
    keep(late.at(-1).materialIds);
    dropLate();
  }, [late, keep, dropLate]);

  return {
    childId,
    text,
    photo,
    problem,
    onText(value) {
      setText(value);
      setProblem('');
    },
    onSend() {
      const { state, fix, ids } = photo.attached ?? {};
      if (state === 'sending') return;
      if (state === 'failed')
        return setProblem(fix === 'again' ? 'Send it again, or remove it.' : 'Add another one, or remove this one.');
      if (!ask({ text, materialIds: ids })) return;
      setText('');
      photo.clear();
    },
    getTalkId: open,
  };
}
