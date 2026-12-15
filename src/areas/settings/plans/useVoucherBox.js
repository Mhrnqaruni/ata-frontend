// The voucher box's steps (Phase 1.67, design §3.2, SOT-4.1): the code, what it gives (a check writes nothing), and done.
// A link's code is checked at once but never used without a press; after a use every plan read is fetched again (SOT-7.2).
// Area: settings

import { useCallback, useEffect, useRef, useState } from 'react';
import { refreshPlan } from '../../../services/plansService';
import { redeemVoucher } from '../../../services/vouchersService';
import { blankCode, refusalMessage } from './voucherRules';
import { REFUSED } from './voucherWords';

/**
 * { code, setCode, step ('code' | 'answer' | 'done'), busy, message, answer, result, check, choose, use, cancel, another,
 * focusTick }. `org` is the tab's organisation's name and `personalId` the Personal space's id, for the refusals'
 * words; `linkCode` a code from an email's link. `focusTick` changes whenever focus should move to the current step's
 * first control.
 */
export function useVoucherBox({ org = '', personalId = null, linkCode = '' } = {}) {
  const [code, setCodeText] = useState('');
  const [step, setStep] = useState('code');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState(null);
  const [answer, setAnswer] = useState(null);
  const [result, setResult] = useState(null);
  const [focusTick, setFocusTick] = useState(0);
  const running = useRef(false); // presses while checking or using are ignored; the button is never disabled
  const moveFocus = () => setFocusTick((tick) => tick + 1);

  const run = useCallback(
    async ({ typed, spaceId = null, use = false }) => {
      if (running.current) return;
      running.current = true;
      setBusy(true);
      try {
        const reply = await redeemVoucher({ code: typed, spaceId, use });
        setMessage(null);
        if (use || reply.repeat) {
          // A second press for this space shows the same success (SOT-4.4 step 3)
          setResult(reply);
          setStep('done');
          if (reply.used) refreshPlan();
        } else {
          setAnswer(reply);
          setStep('answer');
        }
      } catch (error) {
        // Refused, at the check or because something changed since: back to the code, with the words under it
        setMessage(refusalMessage(error.refusal, { org, personalId, sentSpace: Boolean(spaceId) }));
        setStep('code');
      } finally {
        running.current = false;
        setBusy(false);
        setFocusTick((tick) => tick + 1);
      }
    },
    [org, personalId]
  );

  // The email's code: filled in and checked once, with focus then on "Use voucher" (design §3.1, the flows)
  const taken = useRef('');
  useEffect(() => {
    if (!linkCode || taken.current === linkCode) return;
    taken.current = linkCode;
    setCodeText(linkCode);
    run({ typed: linkCode });
  }, [linkCode, run]);

  const setCode = (value) => {
    setCodeText(value);
    if (message) setMessage(null);
  };
  const check = () => {
    if (running.current) return;
    if (blankCode(code)) {
      setMessage(REFUSED.empty);
      moveFocus();
      return;
    }
    run({ typed: code });
  };
  // Another organisation: checked again for it, so the lines always match the choice (QA Q25)
  const choose = (spaceId) => run({ typed: code, spaceId });
  const use = () => run({ typed: code, spaceId: answer?.spaceId ?? null, use: true });
  const cancel = () => {
    if (running.current) return;
    setStep('code');
    moveFocus();
  };
  const another = () => {
    setCodeText('');
    setMessage(null);
    setAnswer(null);
    setResult(null);
    setStep('code');
    moveFocus();
  };

  return { code, setCode, step, busy, message, answer, result, check, choose, use, cancel, another, focusTick };
}
