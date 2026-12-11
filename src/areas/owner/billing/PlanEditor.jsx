// The Edit plan page's working part: the form, and the save. A save first asks the server who it reaches, then opens
// the confirmation with what changes, those counts and a reason (design §3.12, R19, R36); it makes a new plan version.
// Area: owner

import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Alert, Button } from '@mui/material';
import { useSnackbar } from '../../../hooks/useSnackbar';
import { ownerError } from '../ownerApi';
import { usePreviewPlan, useSavePlan } from '../ownerQueries';
import { SAVE_FAILED } from './billingWords';
import PlanForm from './PlanForm';
import ReasonDialog from './ReasonDialog';
import { editBase, formToBody, planChanged, planToForm, readPreview, validatePlan } from './planRules';
import { saveSummary } from './planSummary';
import './planPages.css';

// A short bulleted list, or nothing when there are no lines.
function Lines({ lines }) {
  if (!lines.length) return null;
  return (
    <ul className="owner-affected">
      {lines.map((line) => (
        <li key={line}>{line}</li>
      ))}
    </ul>
  );
}

// Plain sentences under the lines: what the save means for the people on the plan.
const Notes = ({ lines }) =>
  lines.map((line) => (
    <p className="owner-plan-note" key={line}>
      {line}
    </p>
  ));

// `credits` is { on, amount }: whether credits are on, and the plan's amount in words (Edit plan's Credits card).
export default function PlanEditor({ plan, credits }) {
  const { showSnackbar } = useSnackbar();
  const base = editBase(plan); // the form starts from the newest version, and "changed" means changed from it
  const [form, setForm] = useState(() => planToForm(base));
  const [reviewing, setReviewing] = useState(null); // { body, summary } while the confirmation is open
  const [notice, setNotice] = useState('');
  const preview = usePreviewPlan(plan.code);
  const save = useSavePlan(plan.code);
  const errors = validatePlan(form);
  const canSave = planChanged(form, base) && Object.keys(errors).length === 0;

  async function review(event) {
    event.preventDefault();
    if (!canSave || preview.isPending) return;
    setNotice('');
    const body = formToBody(form);
    try {
      const reach = readPreview(await preview.mutateAsync({ body }));
      // what this save changes, from the version the form started from (#342b), and what that means for who's on it
      const was = formToBody(planToForm(base));
      setReviewing({
        body,
        summary: saveSummary({ plan, was, body, preview: reach, creditsOn: Boolean(credits?.on) }),
      });
    } catch (failure) {
      setNotice(ownerError(failure, SAVE_FAILED));
    }
  }

  async function confirm(reason) {
    const saved = await save.mutateAsync({ body: { ...reviewing.body, reason } });
    setReviewing(null);
    showSnackbar(`${saved.plan.name} saved as version ${saved.plan.version}.`, 'success');
  }

  return (
    <>
      <form noValidate onSubmit={review}>
        <PlanForm credits={credits} errors={errors} form={form} onChange={setForm} plan={plan} />
        {notice ? <Alert severity="error">{notice}</Alert> : null}
        <div className="owner-form-actions mst-g1 mst-rim">
          <Button component={Link} to="/owner/plans">
            Cancel
          </Button>
          <Button data-mst="owner-plan-save" disabled={!canSave || preview.isPending} type="submit" variant="contained">
            {preview.isPending ? 'Checking…' : 'Save changes'}
          </Button>
        </div>
      </form>
      {reviewing ? (
        <ReasonDialog
          intro={
            <>
              <Lines lines={reviewing.summary.changes} />
              <Lines lines={reviewing.summary.reach} />
              <Notes lines={reviewing.summary.notes} />
            </>
          }
          onClose={() => setReviewing(null)}
          onSubmit={confirm}
          title={`Save ${form.name.trim() || plan.name}?`}
          verb="Save changes"
        />
      ) : null}
    </>
  );
}
