// "Restore early access" on a teacher's page (design §3.10, SOT-6.1, D19): the owner's usual reason dialog, saying until
// when early access comes back. That date is Plan settings', not the plan block's, hence a dialog of its own.
// Area: owner

import { useSnackbar } from '../../../hooks/useSnackbar';
import ReasonDialog from '../billing/ReasonDialog';
import { titleFor } from '../billing/actionRules';
import { usePlanSettings, useSpaceAction } from '../ownerQueries';
import { RESTORE_ACCESS, restoreLine } from './accessRules';

export default function RestoreAccessDialog({ spaceId, label, onClose }) {
  const { showSnackbar } = useSnackbar();
  const endsOn = usePlanSettings().data?.early_access_end_on;
  const run = useSpaceAction();

  async function submit(reason) {
    const result = await run.mutateAsync({ id: spaceId, body: { action: RESTORE_ACCESS.key, params: {}, reason } });
    showSnackbar(result?.summary || 'Early access restored.', 'success');
    onClose();
  }

  return (
    <ReasonDialog
      intro={<p className="owner-dialog-line">{restoreLine(endsOn)}</p>}
      onClose={onClose}
      onSubmit={submit}
      title={titleFor(RESTORE_ACCESS, label)}
      verb={RESTORE_ACCESS.label}
    />
  );
}
