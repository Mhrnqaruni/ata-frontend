// How far the feedback is, on the pages (Phase 1.73, design part 4): the box on a paper and the one over all students, each
// with its button when it stopped, and a row's small line. They read the one call themselves, so the page isn't drawn again.
// Area: assessments

import { useRef, useState } from 'react';
import { Button, CircularProgress } from '@mui/material';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import { feedbackCost } from '../../../components/assessments/costLine';
import { useSnackbar } from '../../../hooks/useSnackbar';
import { isPlanLimit } from '../../settings/planLimit';
import { usePlanMe } from '../../settings/queries';
import { usesLine } from '../markedPapers';
import { preparedWords, pressRefused } from '../realisticRules';
import realisticService from '../realisticService';
import { classLine, fromFirstPress, paperLine, WORDS } from './feedbackRules';
import { isLost, useFeedback, useRan } from './useFeedback';
import WaitLine from './WaitLine';
import { isRunning } from './waitRules';
import './feedback.css';

// The one button of a line that stopped. It rests until the press is answered; a refusal says why, and the plan's own
// refusal has opened its dialog by itself.
function AgainButton({ label, press }) {
  const [busy, setBusy] = useState(false);
  const { showSnackbar } = useSnackbar();
  const run = async () => {
    setBusy(true);
    try {
      await press();
    } catch (error) {
      if (!isPlanLimit(error)) showSnackbar(pressRefused(error), 'error', error.reference);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button
      disabled={busy}
      onClick={run}
      size="small"
      startIcon={busy ? <CircularProgress aria-hidden="true" size={14} /> : null}
      variant="outlined"
    >
      {label}
    </Button>
  );
}

/** A line that stopped, with the credits that its button costs: `costs` is for how many students, or nothing. */
export function StoppedLine({ costs, ...line }) {
  const { me } = usePlanMe();
  const uses = usesLine(feedbackCost(me, costs));
  return <WaitLine note={uses && `${uses}.`} {...line} />;
}

// One line as the rules give it: while it runs with its note, and else with its button.
function Line({ line, feedback, note, press, box }) {
  if (isRunning(line.wait))
    return (
      <WaitLine
        at={feedback.dataUpdatedAt}
        box={box}
        lost={isLost(feedback)}
        note={note}
        wait={line.wait}
        what={line.what}
      />
    );
  const button = line.button ? <AgainButton label={line.button} press={press} /> : null;
  return <StoppedLine action={button} box={box} costs={line.costs} wait={line.wait} what={line.what} />;
}

/** The box under the head of a student's paper; nothing while there's nothing to say. */
export function PaperFeedbackLine({ jobId, entityId }) {
  const feedback = useFeedback(jobId, (all) => all.students[entityId] ?? null);
  const ran = useRan(isRunning(feedback.data));
  const line = paperLine(feedback.data, ran);
  if (!line) return null;
  const press = () => realisticService.prepareRealistic(jobId, entityId);
  return <Line box feedback={feedback} line={line} note={WORDS.leave} press={press} />;
}

/**
 * The box over all students. `rows`: the page's own, for the names. `inWindow`: without the box, in the marked papers'
 * window, and only while something waits or runs.
 */
export function ClassFeedbackLine({ jobId, rows, inWindow = false }) {
  const { showSnackbar } = useSnackbar();
  const feedback = useFeedback(jobId, (all) => all);
  const { data, dataUpdatedAt } = feedback;
  const ran = useRan(Boolean(data?.wait));
  const first = useRef(null); // the first press this page has seen, so the bar doesn't go back when that one is ready
  if (!data || (inWindow && !data.wait)) return null;

  const [wait, press] = fromFirstPress(data.wait, dataUpdatedAt, first.current);
  first.current = wait ? press : null;
  const nameOf = (id) => rows.find((row) => row.entityId === id)?.studentName || '1 student';
  const line = classLine({ ...data, wait }, nameOf, ran, inWindow);
  if (!line) return null;
  const again = async () => {
    const counts = await realisticService.prepareAll(jobId, line.again);
    if (!counts.queued && !counts.preparing) showSnackbar(preparedWords(counts), 'info');
  };
  const note = inWindow ? WORDS.close : WORDS.leave;
  return <Line box={!inWindow} feedback={feedback} line={line} note={note} press={again} />;
}

/** The small line under a student's status in the table: `line` is rowLines()'s, or undefined. */
export function RowFeedback({ line }) {
  if (!line) return null;
  return (
    <span className="mst-row-feedback">
      {line.warns ? (
        <WarningAmberRounded aria-hidden="true" color="warning" sx={{ mr: 0.5, fontSize: 14, verticalAlign: '-2px' }} />
      ) : null}
      {line.text}
    </span>
  );
}
