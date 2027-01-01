// The wizard's server draft (Phase 1.64, SOT-3): names it (Phase 1.73), saves the teacher's edits, says how the saving
// stands, and what an opened draft shows. The rules and the saver are serverDraftRules.js's.
// Area: assessments

import { useCallback, useEffect, useRef, useState } from 'react';
import analysisService from '../../services/analysisService';
import { askFirst } from '../../services/leaving';
import { invalidateTeacher } from '../../services/queryCache';
import { backTo, createSaver, opening, savingState, startDraft } from './serverDraftRules';

export { backTo, opening };

/**
 * @param {object} wizard - `state` (the wizard's), `analysisId` (the reading in the address), `analysis` (its last
 *   status from the server) and `retry` (a retry is never a draft)
 * @returns {{ open: boolean, draftId: string|undefined, failed: boolean, waiting: boolean, refused: string,
 *   closed: string, otherSpace: boolean, start: Function, name: Function, naming: boolean }} `open`: a draft is open,
 *   also while its paper is read, so the subtitle says Draft saved; `draftId`: its reading, which the next paper, Read
 *   again and Draft with AI replace; `failed`: the last save or the naming failed or was refused, or saving is paused
 *   (Changes not saved); `waiting`: a change isn't on the server yet (Saving…);
 *   `refused`: a refused save's or Start's words, after which nothing saves; `successor`: the reading that took the
 *   draft's place meanwhile, if that's why; `closed` and `otherSpace`: the
 *   opened draft's line, in place of the steps (design §3.6); `start(run)`: Start grading through startDraft; `name()`:
 *   makes a draft of a new assessment and returns it, or null when that didn't work; `naming`: that runs
 */
export default function useServerDraft({ state, analysisId, analysis, retry }) {
  const [draftId, setDraftId] = useState(undefined); // the open draft's reading
  const [saving, setSaving] = useState({ failed: false, waiting: false, refused: '' });
  const [saver] = useState(() =>
    createSaver(analysisService.saveDraft, (news) => setSaving((now) => ({ ...now, ...news })))
  );
  const { closed, otherSpace } = analysis && !retry ? opening(analysis) : { closed: '', otherSpace: false };
  // While a reading runs nothing saves (Q1-23): only an open, completed reading's questions in this space. After a
  // failed Read again or a refused Draft with AI the wizard is back on the draft, so saving goes on (savingState).
  const { ready, paused } = savingState({
    retry,
    closed,
    otherSpace,
    analysisId,
    draftId,
    analysis,
    status: state.status,
    config: state.config,
  });
  const body = ready
    ? JSON.stringify({
        assessmentName: state.assessmentName,
        classId: state.classId,
        audience: state.audience,
        config: state.config || undefined, // not there yet: the server leaves the questions alone
      })
    : null;
  const savedAt = analysis?.draft?.savedAt ?? null;
  useEffect(() => {
    if (saver.see(analysisId, body, savedAt) !== 'opened') return;
    setDraftId(analysisId);
    void invalidateTeacher(['drafts']); // a reading ended: its card, in Assessments (Q2-18)
  }, [saver, analysisId, body, savedAt]);
  useEffect(() => () => saver.end(), [saver]);
  // The tab closes or loads again before a change is on the server: it goes at once. A long paper's change may not get
  // there in time, so the browser asks, and while it asks the change arrives. It listens all the time: who closes the
  // tab right after the last key is faster than another render. Phones only have `pagehide`, and never ask.
  useEffect(() => {
    const closing = (event) => {
      if (saver.close()) askFirst(event);
    };
    const events = ['beforeunload', 'pagehide'];
    events.forEach((name) => window.addEventListener(name, closing));
    return () => events.forEach((name) => window.removeEventListener(name, closing));
  }, [saver]);
  const start = useCallback(
    (run) =>
      startDraft(saver, run, {
        refuse: (words) => setSaving((now) => ({ ...now, refused: words })),
        refresh: () => void invalidateTeacher(['drafts']),
      }),
    [saver]
  );
  // "Next: Define questions" on a new assessment (Phase 1.73, W2). Its id stays the same until it's answered, so two
  // presses, or a second try after no answer, make one draft (trap 5).
  const [naming, setNaming] = useState(''); // 'running'; 'failed'; 'never': an older server can't, so nothing is said
  const newId = useRef(null);
  const name = async () => {
    if (['running', 'never'].includes(naming)) return null;
    newId.current ??= crypto.randomUUID();
    const { assessmentName, classId, audience } = state;
    setNaming('running');
    try {
      const draft = await analysisService.name({ requestId: newId.current, assessmentName, classId, audience });
      newId.current = null;
      setNaming('');
      return draft;
    } catch (error) {
      setNaming([404, 405].includes(error.response?.status) ? 'never' : 'failed');
      return null;
    }
  };
  const unnamed = naming === 'failed' && !analysisId;
  return {
    open: Boolean(draftId || analysis?.state || unnamed) && !closed && !otherSpace,
    draftId,
    failed: saving.failed || Boolean(saving.refused) || paused || unnamed,
    waiting: saving.waiting,
    refused: saving.refused,
    successor: saving.refused ? saving.successor : undefined,
    closed,
    otherSpace,
    start,
    name,
    naming: naming === 'running',
  };
}
