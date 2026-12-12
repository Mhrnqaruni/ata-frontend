// The wizard's server draft (Phase 1.64, SOT-3): saves the teacher's edits after a completed reading, says how the
// saving stands, and what an opened draft shows. The rules and the saver are serverDraftRules.js's.
// Area: assessments

import { useCallback, useEffect, useState } from 'react';
import analysisService from '../../services/analysisService';
import { invalidateTeacher } from '../../services/queryCache';
import { backTo, createSaver, opening, savingState, startDraft } from './serverDraftRules';

export { backTo, opening };

/**
 * @param {object} wizard - `state` (the wizard's), `analysisId` (the reading in the address), `analysis` (its last
 *   status from the server) and `retry` (a retry is never a draft)
 * @returns {{ open: boolean, draftId: string|undefined, failed: boolean, refused: string, closed: string,
 *   otherSpace: boolean, start: Function }} `open`: a draft is open, so the subtitle says Draft saved; `draftId`: its
 *   reading, which Read again and Draft with AI replace; `failed`: the last save failed or was refused, or saving is
 *   paused (Changes not saved); `refused`: a refused save's or Start's words, after which nothing saves; `closed` and `otherSpace`: the
 *   opened draft's line, in place of the steps (design §3.6); `start(run)`: Start grading through startDraft
 */
export default function useServerDraft({ state, analysisId, analysis, retry }) {
  const [draftId, setDraftId] = useState(undefined); // the open draft's reading
  const [saving, setSaving] = useState({ failed: false, refused: '' });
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
    ? JSON.stringify({ assessmentName: state.assessmentName, audience: state.audience, config: state.config })
    : null;
  const savedAt = analysis?.draft?.savedAt ?? null;
  useEffect(() => {
    if (saver.see(analysisId, body, savedAt) !== 'opened') return;
    setDraftId(analysisId);
    void invalidateTeacher(['drafts']); // a reading completed: its card, in Assessments (Q2-18)
  }, [saver, analysisId, body, savedAt]);
  useEffect(() => () => saver.end(), [saver]);
  const start = useCallback(
    (run) =>
      startDraft(saver, run, {
        refuse: (words) => setSaving((now) => ({ ...now, refused: words })),
        refresh: () => void invalidateTeacher(['drafts']),
      }),
    [saver]
  );
  return {
    open: Boolean(draftId) && !closed && !otherSpace,
    draftId,
    failed: saving.failed || Boolean(saving.refused) || paused,
    refused: saving.refused,
    closed,
    otherSpace,
    start,
  };
}
