// "Change model: Mark students' work" (Phase 1.70, design.md §3.4, §3.6): the models with what they cost and how well they did,
// the fallback, what will change, and the reason. Undo is the same dialog, with the pair from before picked.
// Area: owner

import { Fragment, useState } from 'react';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import { useSnackbar } from '../../../hooks/useSnackbar';
import ReasonDialog from '../billing/ReasonDialog';
import { useSaveAiModel } from '../ownerQueries';
import { FallbackPick, MainPick } from './ModelPick';
import {
  basisLine,
  bodyOf,
  boxOf,
  fallbackFor,
  LAST_LINE,
  offered,
  savedWords,
  startPick,
  troubleLine,
  UNDO_REASON,
  verbOf,
} from './modelRules';

const Amber = ({ children }) => (
  <p className="owner-model-warn">
    <WarningAmberRounded aria-hidden="true" />
    <span>{children}</span>
  </p>
);

function WhatChanges({ box }) {
  return (
    <div className="owner-box" data-mst="what-changes" data-tone={box.warns ? 'warn' : undefined} role="status">
      {box.lines.map(({ text, warning }) => (
        <Fragment key={text}>
          {warning ? <Amber>{warning}</Amber> : null}
          <p className="owner-box-line">{text}</p>
        </Fragment>
      ))}
      <p className="owner-box-result">{LAST_LINE}</p>
    </div>
  );
}

// `data` and `job` stay as they were when it opened, so that a change by someone else in the meantime is noticed.
export default function ChangeModelDialog({ data, job, undo = false, onClose }) {
  const { models, own, others } = offered(data, job);
  const [pick, setPick] = useState(() => startPick(job, models, undo));
  const save = useSaveAiModel();
  const { showSnackbar } = useSnackbar();
  const box = boxOf(job, pick, models);
  const trouble = troubleLine(job);
  const company = (models.find((model) => model.id === pick.main) || job.main).company;

  async function submit(reason) {
    const saved = await save.mutateAsync({ id: job.job, body: bodyOf(job, pick, reason) });
    showSnackbar(savedWords(job, saved), 'success');
    onClose();
  }

  return (
    <ReasonDialog
      busyWords="Checking…"
      intro={trouble ? <Amber>{trouble}</Amber> : null}
      onClose={onClose}
      onSubmit={submit}
      ready={Boolean(box)}
      reasonRows={1}
      startReason={undo ? UNDO_REASON : ''}
      title={`Change model: ${job.label}`}
      verb={verbOf(job, pick, models)}
      width={760}
    >
      <p className="owner-model-basis">{basisLine(job)}</p>
      <MainPick
        job={job}
        main={pick.main}
        onPick={(main) => setPick({ main, fallback: fallbackFor(main, pick.fallback, job, models) })}
        others={others}
        own={own}
      />
      <FallbackPick
        models={models.filter((model) => model.company !== company)}
        onPick={(fallback) => setPick({ ...pick, fallback })}
        value={pick.fallback}
      />
      {box ? <WhatChanges box={box} /> : null}
    </ReasonDialog>
  );
}
