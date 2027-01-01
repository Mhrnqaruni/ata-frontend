// What the window that moves a teacher's work holds, and its two calls: the look at what would move, and the press
// (Phase 1.58; design.md sections 3.2 and 4). The ticks and the answers stay as long as the window is open.
// Area: space_moves

import { useCallback, useEffect, useReducer, useRef } from 'react';
import { codeOf } from '../../services/organizationService';
import { checkMove, forgetWork, moveWork } from '../../services/spaceMovesService';
import { follow } from '../assessments/wizardDraft';
import {
  answerOne,
  answerRest,
  chosenOf,
  keyOf,
  nextOpen,
  pairsOf,
  startAnswers,
  toBring,
  toSend,
  withQuestions,
} from './moveRules';
import { isOver, troubleWords } from './words';

/**
 * page: 'looking', 'comes', 'choose' (Choose classes), 'there' (Show them), 'questions', 'checking' (whether it worked) or
 * 'done'; check: the server's answer to the look, null when it failed; ticks: the check, or its copy with what was ticked since
 * (moveRules); trouble: { code, … } when it didn't work or something still runs; marked: { key } of the question that "Show
 * next" went to; busy: the work is being moved, and nothing else can be pressed.
 */
const START = {
  page: 'looking',
  check: null,
  ticks: null,
  answers: {},
  trouble: null,
  marked: null,
  receipt: null,
  busy: false,
};

const AGAIN_MS = 10_000; // how often the window looks again by itself while something still runs
const AWAKE_MS = 500; // how long the button that has just woken up takes no press

// It moved in another tab, or its last day is over: the pages look again.
const OFFERS_ARE_OLD = ['NOTHING_TO_MOVE', 'CLASSES_GONE', 'TOO_LATE'];

// The server's refusal: its code, and the last day that the way back was open.
function refusalOf(error) {
  const code = codeOf(error);
  if (OFFERS_ARE_OLD.includes(code)) forgetWork();
  return { code, endedOn: error.response?.data?.ended_on };
}

/** `choice` is what moves, as the server reads it: { direction, organization_id, bringing_id }, the same object all the time. */
export default function useMove(choice) {
  const [state, set] = useReducer((now, next) => ({ ...now, ...next }), START);
  const { page, check, ticks, answers, trouble, marked } = state;
  const requestId = useRef(null);
  const wokeAt = useRef(0);

  // What would move now, as the window holds it; no check when the look failed.
  const ask = useCallback(
    async ({ ticks, answers }) => {
      try {
        const fresh = await checkMove({ ...choice, ...(ticks && toBring(ticks)), answers: toSend(answers) });
        const trouble = fresh.running.length ? { code: 'WORK_RUNNING' } : null;
        return { check: fresh, ticks: fresh, answers: startAnswers(fresh, answers), trouble };
      } catch (error) {
        const refusal = refusalOf(error);
        return { check: null, trouble: isOver(troubleWords(refusal)) ? refusal : { code: 'LOOK' } };
      }
    },
    [choice]
  );
  const look = useCallback(
    async (from = START, next = 'comes') => {
      set({ page: 'looking', ticks: from.ticks, trouble: null });
      const found = await ask(from);
      set({ page: found.check ? next : 'comes', ...found });
    },
    [ask]
  );
  useEffect(() => {
    void look();
  }, [look]);

  // While something still runs, the window looks again by itself: the times follow, and in the end the box goes and the button
  // wakes up (Phase 1.73, W6). It never moves anything by itself. Without a connection the last answer stays.
  const runs = page === 'comes' && trouble?.code === 'WORK_RUNNING';
  useEffect(() => {
    if (!runs) return undefined;
    let here = true;
    const timer = setInterval(async () => {
      const found = await ask({ ticks, answers });
      if (!here || found.trouble?.code === 'LOOK') return;
      if (!found.trouble) wokeAt.current = Date.now();
      set(found);
    }, AGAIN_MS);
    return () => {
      here = false;
      clearInterval(timer);
    };
  }, [runs, ask, ticks, answers]);

  async function move() {
    if (Date.now() - wokeAt.current < AWAKE_MS) return; // meant for "Check again", which stood there a moment ago
    requestId.current ??= crypto.randomUUID(); // one press, one id: sent again only when its answer was lost
    set({ busy: true });
    const request = { ...choice, ...toBring(check), answers: toSend(answers), request_id: requestId.current };
    try {
      const receipt = await moveWork(request, () => set({ page: 'checking' }));
      if (receipt.everything) {
        // a set-up kept for New assessment goes along
        if (choice.direction === 'bring') follow(choice.organization_id);
        else follow(null, choice.organization_id);
      }
      set({ page: 'done', receipt, busy: false });
    } catch (error) {
      if (!error.lost) requestId.current = null;
      set({ busy: false, ...refused(error) });
    }
  }

  // Where the window goes when the press was refused: page 1 with the box, or back to the questions with the new ones on top.
  function refused(error) {
    const refusal = error.lost ? { code: 'LOST' } : refusalOf(error);
    const { code } = refusal;
    const { running, questions } = error.response?.data ?? {};
    if (code === 'ANSWERS_NEEDED') {
      const next = withQuestions(check, questions);
      const trouble = { code, count: questions.length };
      return {
        page: 'questions',
        check: next,
        answers: { ...answers, ...startAnswers({ already_there: [], questions }) },
        marked: { key: keyOf(questions[0]) },
        trouble,
      };
    }
    return {
      page: 'comes',
      check: code === 'WORK_RUNNING' ? { ...check, running } : check,
      trouble: troubleWords(refusal) ? refusal : { code: 'MOVE_FAILED' },
    };
  }

  // Out of "Choose classes": what is ticked counts, and the server says anew what comes. If nothing was pressed there, or
  // nothing is ticked, it stays as it was.
  function chosen() {
    if (ticks === check || chosenOf(ticks).nothing) set({ page: 'comes', ticks: check });
    else void look(state);
  }

  return {
    ...state,
    look: () => look(state),
    move,
    choose: () => set({ page: 'choose', ticks: check }),
    tick: (change) => set({ ticks: { ...ticks, ...change } }),
    chosen,
    chooseAgain: () => look({ ...state, ticks: null }, 'choose'), // from everything that is there now
    show: (page) => set({ page, marked: null, trouble: null }),
    answer: (pair, answer) => set({ answers: answerOne(pairsOf(check), answers, pair, answer) }),
    answerAll: (rest, answer) => set({ answers: answerRest(pairsOf(check), answers, rest, answer) }),
    showNext: () => set({ marked: { key: nextOpen(check, answers, marked?.key) } }),
  };
}
