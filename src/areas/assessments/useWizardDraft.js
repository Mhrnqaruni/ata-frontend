// The wizard's side of the kept set-up (Phase 1.59, SOT-5): it keeps this tab's half-finished New assessment, offers
// it again when the wizard opens without a reading, and puts the teacher's edits back once the reading's result is in.
// Area: assessments

import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import { currentSpace } from '../../services/spaces';
import * as wizardDraft from './wizardDraft';

const spaceId = () => currentSpace()?.id ?? null;

/**
 * @param {object} wizard - the page's parts: `state`, `dispatch`, `step` and `setStep`; `analysisId` (the reading in
 *   the address); `uploading` (its upload not accepted yet); `applied` (the ref holding the id whose result the
 *   config came from); `retry` (a retry never keeps or offers a set-up)
 * @returns {{ shown: object|null, afterResult: Function, forget: Function, clear: Function, startAgain: Function }}
 */
export default function useWizardDraft({ state, dispatch, step, setStep, analysisId, uploading, applied, retry }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [shown, setShown] = useState(null); // the set-up the alert names
  const live = useRef({});
  live.current = { user, retry };
  // The kept set-up for the reading in the address, held until its result is in, so no save overwrites it first.
  const holding = useRef(null);
  const savedFor = useRef(null);
  const offered = useRef(false);

  // Opened without a reading: go to the kept one, if this teacher has one in this space. The restore does the rest.
  // Only on opening: a reading refused later must not send the teacher to an older one.
  useEffect(() => {
    if (offered.current || !user) return;
    offered.current = true;
    if (retry || analysisId) return;
    const path = wizardDraft.returnPath(user.id, spaceId());
    if (path) navigate(path, { replace: true });
  }, [retry, analysisId, user, navigate]);

  useEffect(() => {
    if (retry || !user || !analysisId || holding.current?.analysisId === analysisId) return;
    const record = wizardDraft.read(user.id, spaceId());
    holding.current = record?.analysisId === analysisId ? record : null;
  }, [retry, user, analysisId]);

  // Keep the reading's id as soon as its upload is accepted, and the edits half a second after the last one. After
  // the files are replaced (no questions, this reading applied), the last reading with questions stays kept.
  useEffect(() => {
    if (retry || !user || !analysisId || uploading || holding.current?.analysisId === analysisId) return undefined;
    if (!state.config && applied.current === analysisId) return undefined;
    const write = () =>
      wizardDraft.save({
        userId: user.id,
        spaceId: spaceId(),
        analysisId,
        resultOf: applied.current,
        step,
        config: state.config,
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
  }, [
    retry,
    user,
    analysisId,
    uploading,
    applied,
    step,
    state.config,
    state.uploadMode,
    state.assessmentName,
    state.outsiders,
  ]);

  // Called by the page right after a reading's result is applied. The kept config goes back only onto the reading it
  // was edited from; a set-up kept while "Draft with AI" ran keeps the draft, which already holds the edits.
  const afterResult = useCallback(
    (id) => {
      const record = holding.current?.analysisId === id ? holding.current : null;
      holding.current = null;
      if (!record || live.current.retry) return;
      if (record.resultOf === id && record.config) dispatch({ type: 'PARSE_SUCCESS', payload: record.config });
      const field = (name, value) => dispatch({ type: 'UPDATE_FIELD', payload: { field: name, value } });
      if (record.uploadMode) field('uploadMode', record.uploadMode); // first: a new mode empties the typed names
      field('outsiders', record.outsiders || []);
      if (record.assessmentName) field('assessmentName', record.assessmentName);
      setStep(Math.min(record.step ?? 1, 2)); // Review comes back as Upload answers
      setShown(record);
    },
    [dispatch, setStep]
  );

  // Its restore failed: today's message shows once, and this set-up isn't offered again.
  const forget = useCallback((id) => {
    if (holding.current?.analysisId === id) holding.current = null;
    wizardDraft.forget(id);
  }, []);

  // After a successful Start. A retry's Start leaves a new assessment's set-up alone.
  const clear = useCallback(() => {
    if (!live.current.retry) wizardDraft.clear();
  }, []);

  // Start again: nothing kept, and an empty wizard, with no confirmation (design.md §3).
  const startAgain = useCallback(() => {
    wizardDraft.clear();
    window.location.replace(wizardDraft.WIZARD_PATH);
  }, []);

  return { shown, afterResult, forget, clear, startAgain };
}
