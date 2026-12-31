// The wizard's question paper on its way to the server (Phase 1.73, W2): sends it, and says how that ended, also to a
// wizard that was left meanwhile and opened again. When nobody looks, a refusal is said in a message.
// Area: assessments

import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useSnackbar } from '../../hooks/useSnackbar';
import analysisService from '../../services/analysisService';
import { invalidateTeacher } from '../../services/queryCache';
import { onPapers, papersOnTheWay, sendPaper } from './sendingPapers';
import { sameDocument } from './wizardRules';

const LIMIT = 20 * 1024 * 1024;

/**
 * @param {string|null} analysisId - the draft or reading in the address
 * @param {(end: object, own: boolean) => void} onEnd - how the paper ended (sendingPapers.js's endOf); `own`: this
 *   wizard sent it, so it has the files
 * @returns {{ paper: object|undefined, send: Function }} `paper`: the one on its way, if there is one; `send(state,
 *   more)`: sends the wizard's files, with `more` beside the name and the students, and says whether they left
 */
export default function usePaper(analysisId, onEnd) {
  const papers = useSyncExternalStore(onPapers, papersOnTheWay);
  const [own, setOwn] = useState(null);
  const paper = papers.find(
    (one) => one === own || (analysisId && (one.id === analysisId || one.draftId === analysisId))
  );
  const { showSnackbar } = useSnackbar();
  const latest = useRef(null);
  useEffect(() => {
    latest.current = { onEnd, own };
  });
  useEffect(() => {
    if (!paper) return undefined;
    let looking = true;
    paper.shown = true;
    paper.done.then((end) => looking && latest.current.onEnd(end, paper === latest.current.own));
    return () => {
      looking = false;
      paper.shown = false;
    };
  }, [paper]);

  const pressed = useRef(false); // two presses send it once
  const send = async (state, { retryJobId, replacesAnalysisId }) => {
    const { questionFiles, answerKeyFiles, assessmentName, classId, audience } = state;
    if (pressed.current || paper || !questionFiles.length) return false;
    if ([...questionFiles, ...answerKeyFiles].reduce((sum, file) => sum + file.size, 0) > LIMIT) {
      showSnackbar('Question paper and answer key together must be 20 MB or smaller.', 'error');
      return false;
    }
    pressed.current = true;
    try {
      if (await sameDocument(questionFiles, answerKeyFiles))
        showSnackbar(
          'The same document is in both groups. Both selections are kept; make sure it contains the questions and answers.',
          'warning'
        );
    } catch {
      showSnackbar('The selected file could not be read. Please select it again.', 'error');
      return false;
    } finally {
      pressed.current = false;
    }
    const id = crypto.randomUUID();
    const draft = { assessmentName, classId, audience, retryJobId, replacesAnalysisId };
    const sent = sendPaper({
      id,
      draftId: replacesAnalysisId,
      name: assessmentName,
      files: { question: questionFiles.map((file) => file.name), key: answerKeyFiles.map((file) => file.name) },
      retry: Boolean(retryJobId),
      run: (signal) => analysisService.start(id, draft, questionFiles, answerKeyFiles, signal),
      refresh: () => invalidateTeacher(['drafts']),
    });
    setOwn(sent);
    sent.done.then((end) => {
      if (end.refused && !sent.shown) showSnackbar(`“${assessmentName}”: ${end.refused}`, 'error');
    });
    return true;
  };
  return { paper, send };
}
