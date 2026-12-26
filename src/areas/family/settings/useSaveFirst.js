// The "Save" of a settings page that goes back when it's done, and the question before leaving with something unsaved
// (follow-up, design C11). While anything is unsaved the page stands twice in the history: the phone's Back takes one.
// Area: family

import { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { problemWords } from '../problemWords';
import { useLiveLocation } from '../useDialogParam';

const BACK = ''; // the way she came, not the address of a link

let savedChild = '';
/** The child whose page says "Saved." when it shows next. */
export const justSaved = (childId) => {
  savedChild = childId;
};

/** Whether this child's page says "Saved.": once, on the visit right after. */
export function useJustSaved(childId) {
  const [said] = useState(() => savedChild === childId);
  useEffect(() => {
    savedChild = '';
  }, []);
  return said;
}

/**
 * `changed`: something on the page isn't saved. `save({ back })` saves it; `back`: the page she came from shows next.
 * `up`: the page above, for a page that was opened by its address. `paused`: a view lies over the page.
 * `check()`: the words for what can't be saved as it is, or ''.
 * Returns { busy, problem, asking, saveAndLeave, stay, drop }; SaveFirst.jsx draws the question.
 */
export default function useSaveFirst({ changed, save, up, paused = false, check }) {
  const navigate = useNavigate();
  const { pathname, search, state } = useLocation();
  const live = useLiveLocation();
  const [asked, setAsked] = useState(null); // where she wants to go, while the question is open
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const made = useRef(false); // the page's second entry was made here
  const left = useRef(false); // she's on her way: nothing more is kept
  const second = state?.second === true;

  useEffect(() => {
    if (left.current || paused) return;
    if (changed && !second) {
      // The second entry was there and now it isn't: her Back took it. That asks, and Back once more takes the
      // question away again.
      if (made.current) setAsked((open) => (open === null ? BACK : null));
      made.current = true;
      navigate(pathname + search, { state: { ...state, second: true } });
    } else if (!changed && second) {
      made.current = false;
      navigate(-1); // nothing is left to keep
    }
  }, [changed, second, paused, pathname, search, state, navigate]);

  function go(to) {
    left.current = true;
    setAsked(null);
    const here = live.current?.state;
    if (to !== BACK) navigate(to);
    // where she came from lies below (the child's page, or the page "Books"): the history is walked back
    else if (here?.listBelow || here?.from) navigate(here.second ? -2 : -1);
    else navigate(up, { replace: true });
  }

  // The page's own way back, and the bar's three places on a computer.
  useEffect(() => {
    const byLink = (event) => {
      const link = event.target.closest?.('a[href]');
      if (!link || link.origin !== window.location.origin || link.pathname === window.location.pathname) return;
      if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; // a new tab
      const to = link.classList.contains('pa-back') ? BACK : link.pathname + link.search;
      if (to !== BACK && !changed) return;
      event.preventDefault();
      event.stopPropagation();
      if (changed) setAsked(to);
      else go(to);
    };
    document.addEventListener('click', byLink, true);
    return () => document.removeEventListener('click', byLink, true);
  });

  async function saveAndLeave() {
    if (busy) return;
    const wrong = check?.();
    if (wrong) {
      if (asked !== null) setProblem(wrong); // at the page's foot it stands already
      return;
    }
    const to = asked ?? BACK;
    setBusy(true);
    setProblem('');
    try {
      await save({ back: to === BACK });
    } catch (error) {
      setProblem(problemWords(error));
      setBusy(false);
      return;
    }
    if (live.current) go(to); // she may have left meanwhile
  }

  return {
    busy,
    problem,
    asking: asked !== null,
    saveAndLeave,
    stay: () => {
      setAsked(null);
      setProblem('');
    },
    drop: () => {
      if (!busy) go(asked);
    },
  };
}
