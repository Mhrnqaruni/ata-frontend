// The new-assessment wizard's draft and reading: names the draft, sends its question paper, asks AI for the model
// answers, and follows the reading in the address by its id, so a refresh never posts another AI job.
// Area: assessments

import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSnackbar } from '../../hooks/useSnackbar';
import { useKnownRow } from '../../hooks/useTeacherData';
import analysisService from '../../services/analysisService';
import tagService from '../../services/tagService';
import { doing, stateOf } from './readingState';
import { endOf } from './sendingPapers';
import usePaper from './usePaper';
import useServerDraft, { backTo, opening } from './useServerDraft';
import useWizardDraft from './useWizardDraft';

const NOT_THERE = "This draft isn't there any more. Start a new one here.";
const NOT_ARRIVED = "That didn't reach us. Please try again.";
const NOT_YOURS = 'This analysis is no longer available to this account.';
const TRIES = 6; // for a request without an answer: it may still arrive

// A file of the reading that isn't stored any more: the draft opens without it.
const noFile = (error) => (error.response?.status === 404 ? null : Promise.reject(error));

/**
 * @param {object} wizard - the page's parts: `state`, `dispatch`, `step` and `setStep`; `analysisId`, the draft or
 *   reading in the address; `retryJobId` and `retryLoading`, for a failed marking, which is never a draft
 * @returns {object} `kept` (useWizardDraft) and `server` (useServerDraft); `title`, a draft's name, for under the page's
 *   title: also while it's opening, if the list knew it; `result`, what the reading read; `line`,
 *   while something runs and nothing can be changed (`what`, `wait`, `at`, `lost`, `files`, `listed`; no `what`: the
 *   draft is still opening); `drafting`, AI writes the model answers; `failed`, why the first reading failed; `warning`;
 *   and what the buttons do: `name`, `read`, `prepare`
 */
export default function useReading({ state, dispatch, step, setStep, analysisId, retryJobId, retryLoading }) {
  const navigate = useNavigate();
  const { showSnackbar } = useSnackbar();
  const retry = Boolean(retryJobId);
  const [analysis, setAnalysis] = useState(null); // the server's last answer about the reading in the address
  const [answeredAt, setAnsweredAt] = useState(0);
  const [lost, setLost] = useState(false); // no connection just now
  const [unsure, setUnsure] = useState(null); // { id, word }: a request that got no answer
  const [preparing, setPreparing] = useState(false);
  const [warning, setWarning] = useState('');
  const applied = useRef(null); // the reading whose outcome the page shows
  const restored = useRef(null); // the reading whose name, students and files are in the wizard
  // This tab keeps the set-up through an expired sign-in (SOT-5); never for a retry.
  const kept = useWizardDraft({ state, dispatch, step, analysisId, applied, retry });
  const server = useServerDraft({ state, analysisId, analysis, retry }); // saved on the server
  const { afterResult, forget } = kept;

  const go = (id) => {
    const params = new URLSearchParams(window.location.search);
    if (id) params.set('analysisId', id);
    else params.delete('analysisId');
    navigate({ search: params.toString() }, { replace: true });
  };
  // On to a reading that was just asked for. When this wizard asked, everything is here already: nothing is loaded
  // again, and the page doesn't flash (Phase 1.73, trap 4).
  const follow = ({ id, reading }, word, own = true) => {
    if (own) restored.current = id;
    setAnalysis(reading || null);
    setAnsweredAt(Date.now());
    setUnsure(reading ? null : { id, word });
    setLost(!reading);
    go(id);
  };
  // What the address names isn't there. The address lets go of it, or the next paper would name it and be refused (trap
  // 6): back to its draft, whose files are still here, or with nothing at all to Set up.
  const leave = (words) => {
    dispatch({ type: 'PARSE_FAILURE', payload: words });
    forget(analysisId);
    setAnalysis(null);
    setLost(false);
    if (server.draftId) restored.current = server.draftId;
    else if (!state.assessmentName.trim()) setStep(0);
    go(server.draftId);
  };
  // This draft's paper was sent from somewhere else meanwhile: on to that reading, and say why.
  const overtaken = ({ refused, successor }) => {
    showSnackbar(refused, 'info');
    go(successor);
  };
  const { paper, send } = usePaper(analysisId, (end, own) => {
    if (end.reading || end.unsure) follow(end, 'sending', own);
    else if (end.successor) overtaken(end);
    else if (end.refused && analysisId === end.id) leave(end.refused);
    else if (end.refused) dispatch({ type: 'PARSE_FAILURE', payload: end.refused });
  });

  const here = useRef(true);
  useEffect(() => {
    here.current = true;
    return () => {
      here.current = false;
    };
  }, []);
  const latest = useRef(null);
  useEffect(() => {
    latest.current = { go, leave, sending: Boolean(paper), unsure };
  });

  useEffect(() => {
    if (!analysisId || (retryJobId && retryLoading)) return undefined;
    let stopped = false,
      busy = false,
      done = false,
      timer,
      missing = 0;
    setStep(1);
    if (applied.current !== analysisId) dispatch({ type: 'START_PARSING' }); // not when it went back to its draft
    const restore = async (data) => {
      const draft = { ...data.draft };
      delete draft.retryJobId; // the address has it
      // Reload the already accepted bytes; no new analysis is submitted here.
      const sources = data.sources || [];
      const files = await Promise.all(sources.map((item) => analysisService.source(analysisId, item).catch(noFile)));
      if (stopped) return;
      restored.current = analysisId;
      const filesOf = (role) => files.filter((file, i) => file && sources[i].role === role);
      dispatch({
        type: 'RESTORE_ANALYSIS',
        payload: { ...draft, questionFiles: filesOf('question'), answerKeyFiles: filesOf('key') },
      });
      if (retryJobId || !draft.audience) return;
      tagService
        .preview(draft.audience)
        .then((preview) => {
          if (!stopped)
            dispatch({ type: 'UPDATE_FIELD', payload: { field: 'audienceStudents', value: preview.students } });
        })
        .catch(() => {
          if (!stopped) setWarning('The audience changed. Review your class/tag selection before starting grading.');
        });
    };
    const poll = async () => {
      if (stopped || busy || done) return;
      busy = true;
      try {
        const data = await analysisService.get(analysisId);
        if (stopped) return;
        if (data.closed_reason === 'replaced' && data.successor) {
          done = true; // an old address: on to the reading that took its place
          return latest.current.go(data.successor);
        }
        setAnalysis(data);
        setAnsweredAt(Date.now());
        if (restored.current !== analysisId) await restore(data);
        if (stopped) return;
        setLost(false);
        const first = applied.current !== analysisId;
        if (data.status === 'completed') {
          done = true;
          if (first) {
            applied.current = analysisId;
            dispatch({ type: 'PARSE_SUCCESS', payload: opening(data).config }); // the saved edits, or else the result
            afterResult(analysisId); // the kept edits for this reading, if any
          }
        } else if (['failed', 'interrupted'].includes(data.status)) {
          done = true;
          forget(analysisId);
          const old = backTo(data); // a failed Read again goes back to its draft, also after a reload (Q2-19)
          if (old) {
            dispatch({ type: 'PARSE_FAILURE', payload: data.error || data.message });
            if (applied.current === old) restored.current = old; // its questions and files stay
            latest.current.go(old);
          } else if (first) {
            applied.current = analysisId;
            dispatch({ type: 'READ_FAILED' });
          }
        }
      } catch (error) {
        if (stopped) return;
        const status = error.response?.status;
        const { leave: letGo, sending, unsure: asked } = latest.current;
        if (status === 404 && !sending) {
          const mayArrive = asked?.id === analysisId;
          done = ++missing >= (mayArrive ? TRIES : 1);
          if (done) letGo(mayArrive ? NOT_ARRIVED : NOT_THERE);
        } else if (status === 403) {
          done = true;
          letGo(NOT_YOURS);
        } else if (status === 401) {
          done = true; // the expiry itself: the set-up stays kept
          dispatch({ type: 'PARSE_FAILURE', payload: NOT_YOURS });
        } else if (!sending) setLost(true);
      } finally {
        busy = false;
        if (!stopped && !done && !document.hidden) timer = setTimeout(poll, 5000);
      }
    };
    const visible = () => {
      clearTimeout(timer);
      if (!document.hidden) poll();
    };
    poll();
    document.addEventListener('visibilitychange', visible);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', visible);
    };
  }, [analysisId, retryJobId, retryLoading, afterResult, forget, dispatch, setStep]);

  // A save was refused because the draft's paper was sent from somewhere else: on to that reading.
  const { successor } = server;
  useEffect(() => {
    if (successor) latest.current.go(successor);
  }, [successor]);

  const running = Boolean(paper) || preparing || state.status === 'parsing';

  // "Next: Define questions": from here on the assessment is a draft in the list (Phase 1.73, W2). When that doesn't
  // work, the wizard goes on without one, as before. Returns the draft's id.
  const name = async () => {
    if (retry || analysisId || server.draftId) return server.draftId;
    const draft = await server.name();
    if (!draft) return undefined;
    kept.named();
    if (!here.current) return undefined; // left meanwhile: it's in the list
    if (state.error) dispatch({ type: 'UPDATE_FIELD', payload: { field: 'error', value: null } }); // about another one
    applied.current = draft.id;
    follow({ id: draft.id, reading: draft });
    return draft.id;
  };

  // Sends the question paper and answer key for AI reading. The new reading takes the open draft's place (SOT-4). A
  // draft that couldn't be named before is named now, so its paper never stands beside it as a second one.
  const read = async () => {
    if (running) return;
    const replacesAnalysisId = await name();
    if (await send(state, { retryJobId, replacesAnalysisId })) dispatch({ type: 'START_PARSING' });
  };

  // Asks the AI to draft the shared answers and marking scheme for the questions the teacher has checked.
  const prepare = async () => {
    if (running || !state.config) return;
    const questions = state.config.sections.flatMap((section) => section.questions);
    if (questions.some((q) => !q.text.trim() || !(q.maxScore > 0))) {
      showSnackbar('Check each question and set its marks first.', 'error');
      return;
    }
    setPreparing(true);
    dispatch({ type: 'START_PARSING' });
    const id = crypto.randomUUID();
    const refusal = 'The marking scheme request was not accepted. Your questions are kept.';
    const end = await analysisService
      .reference(
        id,
        { ...state.config, assessmentName: state.assessmentName, classId: state.classId, audience: state.audience },
        { retryJobId, replacesAnalysisId: server.draftId } // Draft with AI takes the open draft's place too
      )
      .then(
        (reading) => endOf(id, null, reading),
        (error) => endOf(id, error, null, refusal) // no answer: it's looked for by its id, never posted twice
      );
    setPreparing(false);
    if (!here.current) return;
    if (end.successor) overtaken(end);
    else if (end.refused) dispatch({ type: 'PARSE_FAILURE', payload: end.refused });
    else follow(end, 'drafting');
  };

  const word = paper
    ? 'sending'
    : preparing
      ? 'drafting'
      : analysis
        ? stateOf(analysis)
        : unsure?.id === analysisId
          ? unsure?.word
          : '';
  const names = (files) => files.map((file) => file.name);
  const line = running && {
    what: doing(word, Boolean(state.config || analysis?.replaces_analysis_id)) || (lost ? 'Opening your draft' : ''),
    wait: (!paper && !preparing && analysis?.wait) || { state: 'running' },
    at: answeredAt,
    lost: lost && !paper,
    files: paper?.files || { question: names(state.questionFiles), key: names(state.answerKeyFiles) },
    // Only a server that knows a draft's state lists it while it's read (an older one: when that's done).
    listed: !retry && !paper && Boolean(analysis?.state),
  };
  const known = useKnownRow('drafts', analysisId);
  const isDraft = server.open || (running && analysisId);
  return {
    kept,
    server,
    title: isDraft ? state.assessmentName || (analysis?.draft || known)?.assessmentName : '',
    result: analysis?.result,
    line: line || null,
    drafting: running && word === 'drafting',
    failed: !running && word === 'failed' ? state.error || analysis.error || analysis.message : '',
    warning,
    name,
    read,
    prepare,
  };
}
