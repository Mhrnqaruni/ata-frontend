// The progress dialog for a student's feedback (SOT-6 frontend): prepares it (or makes the commented paper again), shows how
// far it is (Phase 1.73), then downloads the chosen item. Closing it only stops following; the job keeps going.
// Area: assessments

import { useEffect, useRef, useState } from 'react';
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from '@mui/material';
import { useQueryClient } from '@tanstack/react-query';
import { useSnackbar } from '../../hooks/useSnackbar';
import { StoppedLine } from './progress/FeedbackLines';
import { WORDS as PROGRESS, stepWords } from './progress/feedbackRules';
import { feedbackQuery, isLost, useFeedback } from './progress/useFeedback';
import WaitLine from './progress/WaitLine';
import { isRunning } from './progress/waitRules';
import realisticService, { realisticKey } from './realisticService';
import { doneWords, entryOf, makeAgainOrPrepare, REPORTS, runPreparation, stopWords, WORDS } from './realisticRules';

// The button when it stopped. After a changed mark it's another feedback, and after a failure the same one goes on.
const AGAIN = {
  failed: WORDS.tryAgain,
  plain: WORDS.tryAgain,
  error: WORDS.tryAgain,
  changed: PROGRESS.writeAgain,
};

// A look that comes this late means that the laptop slept: whoever pressed Download isn't waiting for the file any more.
const ASLEEP_MS = 5 * 60 * 1000;

// While it's followed: the same line as on the page, from the same answer. `entry` is what the press said, for the
// moment before that answer comes, and for an older server that doesn't know the question.
function FollowedLine({ jobId, entityId, entry }) {
  const feedback = useFeedback(jobId, (all) => all.students[entityId] ?? null);
  const running = { state: 'running' };
  const now = isRunning(feedback.data) ? feedback.data : (entry ?? running);
  return (
    <WaitLine
      at={feedback.dataUpdatedAt}
      lost={isLost(feedback)}
      note={PROGRESS.close}
      wait={now.wait ?? running}
      what={stepWords(now)}
    />
  );
}

// item: the Download menu's item to download at the end ('pdf', 'docx', 'comments', 'grade', 'again', which redraws
// the commented paper and downloads it, or 'retry', which downloads nothing), or null when closed; jobId, entityId:
// whose; onClose(): closes it; onDone(): it delivered, just before it closes itself.
export default function RealisticProgressDialog({ item, jobId, entityId, onClose, onDone }) {
  const [view, setView] = useState({ phase: 'preparing', entry: null });
  const [round, setRound] = useState(0); // a new round prepares again
  const { showSnackbar } = useSnackbar();
  const queryClient = useQueryClient();
  // The latest callbacks and showSnackbar, so a new one from the parent doesn't start another preparation.
  const latest = useRef({ onClose, onDone, showSnackbar });
  useEffect(() => {
    latest.current = { onClose, onDone, showSnackbar };
  });

  useEffect(() => {
    if (!item) return undefined;
    let closed = false;
    let timer;
    const prepare = () => realisticService.prepareRealistic(jobId, entityId);
    const press =
      item === 'again' ? () => makeAgainOrPrepare(() => realisticService.makeAgain(jobId, entityId), prepare) : prepare;
    const query = feedbackQuery(jobId);
    setView({ phase: 'preparing', entry: null });
    runPreparation({
      prepare: async () => entryOf(await press()),
      // The one call's answer, which the page keeps fresh; without a connection the last one stands. When it says nothing
      // of this student, their own status does: the review was reopened meanwhile, or the server is an older one.
      look: async () => {
        const all = await queryClient.fetchQuery(query).catch(() => queryClient.getQueryData(query.queryKey));
        return all?.students[entityId] ?? entryOf(await realisticService.realisticStatus(jobId, entityId));
      },
      download: item === 'retry' ? null : () => realisticService.download(jobId, entityId, item),
      report: REPORTS.includes(item),
      wait: (ms) =>
        new Promise((resolve) => {
          const from = Date.now();
          timer = setTimeout(() => {
            if (Date.now() - from > ASLEEP_MS) latest.current.onClose(); // the page says when it's ready
            resolve();
          }, ms);
        }),
      onState: (entry, phase) => setView({ phase, entry }),
      stopped: () => closed,
    }).then((end) => {
      queryClient.invalidateQueries({ queryKey: realisticKey(jobId, entityId) });
      // The plain report downloads too, and the dialog stays to say why it's plain and to offer Try again.
      if (end === 'downloaded' || end === 'ready' || end === 'plain') {
        latest.current.showSnackbar(doneWords(item), 'success');
      }
      if (end === 'downloaded' || end === 'ready') {
        latest.current.onDone?.();
        latest.current.onClose();
      }
    });
    return () => {
      closed = true;
      clearTimeout(timer);
    };
  }, [item, round, jobId, entityId, queryClient]);

  const { phase, entry } = view;
  return (
    <Dialog fullWidth maxWidth="xs" onClose={onClose} open={Boolean(item)}>
      <DialogTitle>{WORDS.title}</DialogTitle>
      <DialogContent>
        {phase === 'preparing' ? (
          <FollowedLine entityId={entityId} entry={entry} jobId={jobId} />
        ) : phase === 'download' ? (
          <WaitLine wait={{ state: 'done' }} what={WORDS.downloading} />
        ) : (
          <StoppedLine costs={phase === 'changed' ? 1 : 0} wait={{ state: 'stopped' }} what={stopWords(phase, entry)} />
        )}
      </DialogContent>
      <DialogActions>
        {AGAIN[phase] && (
          <Button onClick={() => setRound((n) => n + 1)} variant="contained">
            {AGAIN[phase]}
          </Button>
        )}
        <Button onClick={onClose}>{WORDS.close}</Button>
      </DialogActions>
    </Dialog>
  );
}
