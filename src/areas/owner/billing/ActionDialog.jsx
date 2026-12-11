// One owner action's dialog (design §3.12, §3.14–3.17): the account in its title, where it stands, its fields, the box of
// what changes and a Reason. When it works, the server's line is the snackbar and the page reads the account again.
// Area: owner

import { useState } from 'react';
import { useSnackbar } from '../../../hooks/useSnackbar';
import { usePlans, useSpace, useSpaceAction } from '../ownerQueries';
import ActionFields from './ActionFields';
import ChangeBox from './ChangeBox';
import ReasonDialog from './ReasonDialog';
import { creditContext, creditsOn } from './actionCredits';
import {
  actionBody,
  changedValues,
  fieldsOf,
  fillSingles,
  initialValues,
  noteFor,
  standingFor,
  titleFor,
  validateAction,
  verbFor,
} from './actionRules';
import './actionBox.css';

// What the dialog says first: an ending's note, or, for a teacher's credits actions, where the account stands.
function Intro({ note, standing }) {
  if (note) return <p className="owner-dialog-line">{note}</p>;
  return standing ? <p className="owner-dialog-standing">{standing}</p> : null;
}

// `spec` is the action (actionRules.ACTIONS), `kind` the space's, `members` the organisation's teachers. `space` and
// `plan` are the account's blocks from its detail: Set seats starts from them and End plan counts the teachers (#342a,
// #342j). `label` is the account's name, which the title carries. `credits`: the space's plan counts credits, so a grant
// gives credits and a limit can be on them (Phase 1.61). `initial` is an object of field values laid over the action's
// starting values, such as `{ user_id }` for a member's own row (lane C3).
//
// The credits row, the plan's amount and each member's credits come from `useSpace(spaceId)`: the Plan section's own
// cached read of the account, so opening a dialog asks for nothing new.
export default function ActionDialog({
  spec,
  kind,
  spaceId,
  members,
  space,
  plan,
  credits = false,
  label,
  initial,
  onClose,
}) {
  const { showSnackbar } = useSnackbar();
  const plans = usePlans().data?.plans;
  const detail = useSpace(spaceId).data;
  const run = useSpaceAction();
  const ctx = {
    kind,
    plans,
    members: detail?.usage?.members ?? members,
    space: space ?? detail?.space,
    plan: plan ?? detail?.plan,
    credits: credits || creditsOn(detail),
    credit: creditContext(detail),
    limits: detail?.limits,
  };
  const [values, setValues] = useState(() => initialValues(spec.key, ctx, initial));
  const fields = fieldsOf(spec.key, values, ctx);
  // A select with one choice holds that choice, whether or not it is drawn (R4).
  const filled = fillSingles(fields, values);
  const errors = validateAction(spec.key, filled, ctx);

  async function submit(reason) {
    const { action, params } = actionBody(spec.key, filled);
    const result = await run.mutateAsync({ id: spaceId, body: { action, params, reason } });
    showSnackbar(result?.summary || `${spec.label}: done.`, 'success');
    onClose();
  }

  return (
    <ReasonDialog
      danger={Boolean(spec.danger)}
      intro={<Intro note={noteFor(spec, kind, ctx.space?.members)} standing={standingFor(spec, ctx)} />}
      onClose={onClose}
      onSubmit={submit}
      ready={Object.keys(errors).length === 0}
      title={titleFor(spec, label)}
      verb={verbFor(spec, filled)}
    >
      <ActionFields
        errors={errors}
        fields={fields}
        onChange={(key, value) => setValues((current) => changedValues(spec.key, current, key, value, ctx))}
        values={filled}
      />
      <ChangeBox action={spec.key} ctx={ctx} values={filled} />
    </ReasonDialog>
  );
}
