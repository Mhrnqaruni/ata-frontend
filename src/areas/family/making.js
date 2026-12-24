// Making something for a child (Phase 1.71, design B5, B7): one press sends the wish and opens its own page, which waits
// with the parent. The page "Practise", Home, a photo and a result all do it through useMaking().
// Area: family

import { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { familyApi } from './familyApi';
import { familyPath } from './familyPaths';
import { withCount } from './helps';
import { problemWords } from './problemWords';
import { useFamily } from './useFamily';

export { wish, wishLike } from './practise/wishes';

const PLACES = {
  check: 'homework',
  quiz: 'quizzes',
  test: 'tests',
  flashcards: 'flashcards',
  mindmap: 'mind-maps',
  story: 'stories',
  learn: 'notebook/explanations',
};

/** The address of something that was made, or is being made, by its kind. */
export const thingPath = (childId, kind, id) => familyPath(childId, PLACES[kind], id);

/**
 * { make, busy, problem }: `make(wish(...))` sends it and opens its page. `busy` is true until then, and `problem` holds
 * the words when it didn't work. The same wish pressed again keeps its id, so there are never two of it. Where something
 * has to be done first, make() takes a function that does it and gives the wish. `words(error)`: a page's own words.
 */
export function useMaking(words = problemWords) {
  const { child } = useFamily();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const ids = useRef(new Map());
  async function make(what, { replace = false } = {}) {
    if (busy) return;
    setBusy(true);
    setProblem('');
    try {
      const wished = withCount(child, typeof what === 'function' ? await what() : what);
      const same = JSON.stringify(wished);
      if (!ids.current.has(same)) ids.current.set(same, crypto.randomUUID());
      // The server may answer with the same wish that is being made already.
      const made = await familyApi.startActivity(child.id, ids.current.get(same), wished);
      navigate(thingPath(child.id, wished.kind, made?.id ?? ids.current.get(same)), { replace });
    } catch (error) {
      setProblem(words(error));
      setBusy(false);
    }
  }
  return { make, busy, problem };
}
