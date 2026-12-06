// A confirmation for one action on the organisation page (design §5): it says what will happen, runs the action when
// confirmed, and shows a refusal inside the dialog in plain words. The lists are read again after a refusal.
// Area: organizations

import { useState } from 'react';
import ConfirmationModal from '../../components/common/ConfirmationModal';
import { codeOf, refreshOrganization } from '../../services/organizationService';
import { CONFIRM, codeWords } from './orgWords';

/**
 * `run()` does the action and `onClose()` closes the dialog once it has. `line` may be empty. `destructive` is the
 * red confirm button; `orgName` is for the refusals that name it.
 */
export default function OrgConfirm({
  title,
  line,
  confirmLabel,
  cancelLabel = CONFIRM.cancel,
  destructive = true,
  orgName,
  run,
  onClose,
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function confirm() {
    setBusy(true);
    setError('');
    try {
      await run();
      onClose();
    } catch (failure) {
      setError(codeWords(codeOf(failure), orgName));
      setBusy(false);
      void refreshOrganization(); // the list may be why it failed: a teacher already gone, an invite already used
    }
  }

  return (
    <ConfirmationModal
      busy={busy}
      busyLabel={`${confirmLabel}…`}
      cancelLabel={cancelLabel}
      confirmLabel={confirmLabel}
      description={line}
      destructive={destructive}
      error={error}
      onClose={onClose}
      onConfirm={confirm}
      open
      title={title}
    />
  );
}
