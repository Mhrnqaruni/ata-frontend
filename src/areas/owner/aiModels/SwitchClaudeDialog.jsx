// "Switch off Claude?" and "Switch on Claude?" (Phase 1.70, design.md §3.5, §5.5): what happens to the work, and the reason.
// While Gemini isn't answering, switching off would stop all AI work, so the dialog says that first.
// Area: owner

import { useState } from 'react';
import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import { useSnackbar } from '../../../hooks/useSnackbar';
import { SAVE_FAILED } from '../billing/billingWords';
import ReasonDialog from '../billing/ReasonDialog';
import { ownerError } from '../ownerApi';
import { useSwitchClaude } from '../ownerQueries';
import { switchWords } from './modelRules';
import SignInDialog from './SignInDialog';
import { needOf } from './signInWords';

// The card's check changes nothing while Claude is on. If another owner has switched it off meanwhile, this is
// what the record says about switching it on again.
const SIGNED_IN_AGAIN = 'Signed in again';

// Without a key that Claude takes, the steps stand in the question's place until Claude answers (the follow-up's
// design.md §3.4). `again`: Claude is on, and its card opened the steps at once.
export default function SwitchClaudeDialog({ data, on, again = false, onClose }) {
  const words = switchWords(on, data);
  const change = useSwitchClaude();
  const { showSnackbar } = useSnackbar();
  const [need, setNeed] = useState(again ? data.claude.reason : '');
  const [typed, setTyped] = useState(''); // the reason, kept for "Check again"
  const [refusal, setRefusal] = useState('');

  async function press(reason) {
    await change.mutateAsync({ body: { is_on: on, reason } });
    showSnackbar(again ? 'Claude is working again.' : words.done, 'success');
    onClose();
  }

  async function submit(reason) {
    try {
      await press(reason);
    } catch (failure) {
      if (!data.claude.sign_in || !needOf(failure)) throw failure; // the question's dialog shows it
      setTyped(reason);
      setNeed(needOf(failure));
    }
  }

  // Claude takes the key now, and refused for something else. When it's on, its card says so.
  function refused(failure) {
    if (again) {
      onClose();
      return;
    }
    setRefusal(ownerError(failure, SAVE_FAILED));
    setNeed('');
  }

  if (need) {
    return (
      <SignInDialog
        again={again}
        data={data}
        need={need}
        onCheck={() => press(again ? SIGNED_IN_AGAIN : typed)}
        onClose={onClose}
        onOther={refused}
      />
    );
  }
  return (
    <ReasonDialog
      busyWords={on ? 'Checking…' : undefined}
      onClose={onClose}
      onSubmit={submit}
      reasonRows={1}
      startReason={typed}
      startRefusal={refusal}
      title={words.title}
      verb={words.verb}
    >
      {words.warning ? (
        <div className="owner-box" data-tone="warn">
          <p className="owner-model-warn">
            <WarningAmberRounded aria-hidden="true" />
            <span>{words.warning}</span>
          </p>
        </div>
      ) : null}
      {words.lines.map((line) => (
        <p className="owner-model-basis" key={line}>
          {line}
        </p>
      ))}
    </ReasonDialog>
  );
}
