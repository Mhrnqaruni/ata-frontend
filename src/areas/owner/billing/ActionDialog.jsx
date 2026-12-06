// One owner action's dialog (design §3.12): its fields, a required Reason, and the action's name as the button. When
// it works, the server's own line is the snackbar ("Trial extended to 31 Dec"), and the page reads the account again.
// Area: owner

import { useState } from 'react';
import { useSnackbar } from '../../../hooks/useSnackbar';
import { usePlans, useSpaceAction } from '../ownerQueries';
import ActionFields from './ActionFields';
import ReasonDialog from './ReasonDialog';
import { actionBody, fieldsOf, initialValues, noteFor, titleFor, validateAction } from './actionRules';

// `spec` is the action (actionRules.ACTIONS), `kind` the space's, `members` the organisation's teachers. `space` and
// `plan` are the account's blocks from its detail: Set seats starts from them and End plan counts the teachers (#342a,
// #342j). `label` is the account's name, which a destructive action's title carries (#342j).
export default function ActionDialog({ spec, kind, spaceId, members, space, plan, label, onClose }) {
  const { showSnackbar } = useSnackbar();
  const plans = usePlans().data?.plans;
  const run = useSpaceAction();
  const ctx = { kind, plans, members, space, plan };
  const [values, setValues] = useState(() => initialValues(spec.key, ctx));
  const errors = validateAction(spec.key, values, ctx);
  const note = noteFor(spec, kind, space?.members);

  async function submit(reason) {
    const { action, params } = actionBody(spec.key, values);
    const result = await run.mutateAsync({ id: spaceId, body: { action, params, reason } });
    showSnackbar(result?.summary || `${spec.label}: done.`, 'success');
    onClose();
  }

  return (
    <ReasonDialog
      danger={Boolean(spec.danger)}
      intro={note ? <p className="owner-dialog-line">{note}</p> : null}
      onClose={onClose}
      onSubmit={submit}
      ready={Object.keys(errors).length === 0}
      title={titleFor(spec, label)}
      verb={spec.label}
    >
      <ActionFields
        errors={errors}
        fields={fieldsOf(spec.key, values, ctx)}
        onChange={(key, value) => setValues((current) => ({ ...current, [key]: value }))}
        values={values}
      />
    </ReasonDialog>
  );
}
