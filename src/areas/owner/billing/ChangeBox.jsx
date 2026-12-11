// The "what changes" box above Reason in an action's dialog (Phase 1.62, R3; design §2): the before → after line, and under
// it, where credits change, what the account will have. Restart trial reads the trial length from Plan settings.
// Area: owner

import { usePlanSettings } from '../ownerQueries';
import { boxOf } from './actionBox';
import './actionBox.css';

function Box({ action, ctx, values }) {
  const box = boxOf(action, values, ctx);
  if (!box) return null;
  return (
    <div aria-label="What changes" className="owner-box" data-mst="owner-change-box" role="group">
      <p className="owner-box-line" data-tone={box.tone}>
        {box.line}
      </p>
      {box.result ? <p className="owner-box-result">{box.result}</p> : null}
    </div>
  );
}

// Only Restart trial needs Plan settings (a new trial's length), so only its box reads them; the answer is cached.
function RestartBox({ ctx, values }) {
  const settings = usePlanSettings().data;
  return <Box action="restart_trial" ctx={{ ...ctx, settings }} values={values} />;
}

export default function ChangeBox({ action, ctx, values }) {
  if (action === 'restart_trial') return <RestartBox ctx={ctx} values={values} />;
  return <Box action={action} ctx={ctx} values={values} />;
}
