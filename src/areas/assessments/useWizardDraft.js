// The wizard's side of the kept set-up (Phase 1.59, SOT-5; Phase 1.64 Step 17): this tab keeps a New assessment's
// set-up only until its reading is done, and puts it back into the fields; after that, the server keeps the draft.
// Area: assessments

import { useCallback, useEffect, useRef } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { currentSpace } from '../../services/spaces';
import * as wizardDraft from './wizardDraft';

const spaceId = () => currentSpace()?.id ?? null;

/**
 * @param {object} wizard - the page's parts: `state`, `dispatch` and `step`; `analysisId` (the reading in the address);
 *   `applied` (the ref holding the id whose outcome the page shows); `retry` (a retry never keeps or offers a set-up)
 * @returns {{ afterResult: Function, forget: Function, named: Function, clear: Function }}
 */
export default function useWizardDraft({ state, dispatch, step, analysisId, applied, retry }) {
  const { user } = useAuth();
  const live = useRef({});
  live.current = { user, retry };
  // The kept set-up for the reading in the address, held until its result is in, so no save overwrites it first.
  const holding = useRef(null);
  const savedFor = useRef(null);

  // Opened without a reading, Create new assessment never goes back to a reading (design §3.5, D12), but a set-up
  // from before any reading comes back into its fields (D44).
  const restored = useRef(false);
  useEffect(() => {
    if (restored.current || retry || analysisId || !user) return;
    restored.current = true;
    const record = wizardDraft.setUpBefore(user.id, spaceId());
    if (!record) return;
    dispatch({ type: 'UPDATE_FIELD', payload: { field: 'assessmentName', value: record.assessmentName || '' } });
    if (record.audience) dispatch({ type: 'UPDATE_FIELD', payload: { field: 'audience', value: record.audience } });
  }, [retry, analysisId, user, dispatch]);

  // The sign-in return still goes back to a reading that was running (services/sides.js).
  useEffect(() => {
    if (retry || !user || !analysisId || holding.current?.analysisId === analysisId) return;
    const record = wizardDraft.read(user.id, spaceId());
    holding.current = record?.analysisId === analysisId ? record : null;
  }, [retry, user, analysisId]);

  // Keep the reading's id as soon as its upload is accepted, and the set-up half a second after the last change, until
  // its result is in: then the server keeps the draft, questions and all (Q2-30).
  useEffect(() => {
    if (retry || !user) return undefined;
    if (!analysisId) {
      // Before any reading: the name and the students, at once, so leaving straight after a change keeps it (D44).
      wizardDraft.keepSetUp(user.id, spaceId(), { assessmentName: state.assessmentName, audience: state.audience });
      return undefined;
    }
    if (holding.current?.analysisId === analysisId || applied.current === analysisId) return undefined;
    const write = () =>
      wizardDraft.save({
        userId: user.id,
        spaceId: spaceId(),
        analysisId,
        step,
        uploadMode: state.uploadMode,
        assessmentName: state.assessmentName,
        outsiders: state.outsiders,
      });
    if (savedFor.current !== analysisId) {
      savedFor.current = analysisId;
      write();
      return undefined;
    }
    const timer = setTimeout(write, 500);
    return () => clearTimeout(timer);
  }, [retry, user, analysisId, applied, step, state.uploadMode, state.assessmentName, state.audience, state.outsiders]);

  // Called by the page right after a reading's result is applied: the reading is a server draft now, so the record is
  // cleared. The set-up kept while it ran (the name, the typed-in students and the way answers come) goes back on; the
  // questions are the server's, and a draft always opens at Define (SOT-3).
  const afterResult = useCallback(
    (id) => {
      const record = holding.current?.analysisId === id ? holding.current : null;
      holding.current = null;
      if (live.current.retry) return;
      wizardDraft.forget(id);
      if (!record) return;
      const field = (name, value) => dispatch({ type: 'UPDATE_FIELD', payload: { field: name, value } });
      if (record.uploadMode) field('uploadMode', record.uploadMode); // first: a new mode empties the typed names
      field('outsiders', record.outsiders || []);
      if (record.assessmentName) field('assessmentName', record.assessmentName);
    },
    [dispatch]
  );

  // Its restore failed: today's message shows once, and this set-up isn't offered again.
  const forget = useCallback((id) => {
    if (holding.current?.analysisId === id) holding.current = null;
    wizardDraft.forget(id);
  }, []);

  // The server has the draft from its name on (Phase 1.73, W2). Kept here as well, "Create new assessment" would bring
  // the name back and make twins (trap 3).
  const named = useCallback(() => {
    if (live.current.user) wizardDraft.keepSetUp(live.current.user.id, spaceId(), {});
  }, []);

  // After a successful Start. A retry's Start leaves a new assessment's set-up alone.
  const clear = useCallback(() => {
    if (!live.current.retry) wizardDraft.clear();
  }, []);

  return { afterResult, forget, named, clear };
}
