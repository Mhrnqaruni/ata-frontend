// The pages that open over a test's own page (Phase 1.71's follow-up, C7): the questions, handing in, the answers. Each has
// its name in the address and its step in the browser's history, so the phone's Back leaves it, and a reload stays there.
// Area: family

import { useEffect, useRef } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useOpenDialog } from '../useDialogParam';
import { viewOver } from './testRules';

const TO_THE_TEST = ['questions', 'gap']; // their arrow, "Stop for now", leads to the test's own page
const ANSWERS = ['look', 'answers', 'share']; // the right answers stand on them

/** `stage` is the test's own page. `closed`: the right answers can't be opened. `last` is lastStage()'s. */
export default function useViews(stage, closed, last) {
  const { pathname, state, key } = useLocation();
  const name = useSearchParams()[0].get('dialog') ?? '';
  const navigate = useNavigate();
  const show = useOpenDialog();
  const view = closed && ANSWERS.includes(name) ? '' : viewOver(stage, name, last);
  // How many of them lie between this one and the test's own page, with this one. "ready" is opened by an arrow, right over it.
  const depth = state?.depth ?? (view === 'ready' ? 1 : 0);

  const leave = () => (depth ? navigate(-depth) : navigate(pathname, { replace: true }));
  // One that was left behind (handed in meanwhile, say) goes out of the history, so that Back is never a dead press.
  const left = useRef('');
  useEffect(() => {
    if (!name || view || left.current === key) return;
    left.current = key;
    leave();
  });

  return {
    view,
    last,
    closed,
    own: pathname,
    // The arrow to the page with the two ways opens it over this one. So the list lies one step further below.
    ready: {
      backTo: `${pathname}?dialog=ready`,
      backState: { ...state, depth: 1, listBelow: state?.listBelow && Number(state.listBelow) + 1 },
    },
    below: state?.below ?? '',
    at: state?.at ?? 0,
    /** `at` is a question's place, for "gap". `replace`: in the place of the one that's open. */
    open(next, { at, replace = false } = {}) {
      const deep = replace ? depth : depth + 1;
      const back = TO_THE_TEST.includes(next) ? deep : Math.min(deep, 1);
      show(next, { depth: deep, listBelow: back, below: view, at }, { replace });
    },
    back: () => (depth ? navigate(-1) : leave()),
  };
}
