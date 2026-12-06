// Opens Stripe's own page in this tab (Phase 1.53, design §3.4 and design §0): the card, receipts, billing details, switching
// and cancelling all live there, and Stripe sends the teacher back to Settings. A failure is one plain sentence.
// Area: settings

import { useCallback, useState } from 'react';
import { useSnackbar } from '../../hooks/useSnackbar';
import { codeOf, openPortal } from '../../services/billingService';
import { BILLING } from './planWords';

/** Returns { open(flow), busy }: `open('card')` for the card update, `open('cancel')` for Stripe's cancel page, `open(null)` for the portal's home. */
export default function usePortal({ organizationId = null } = {}) {
  const { showSnackbar } = useSnackbar();
  const [busy, setBusy] = useState(false);
  const open = useCallback(
    async (flow = null) => {
      setBusy(true);
      try {
        const url = await openPortal({ organizationId, flow });
        if (!url.startsWith('https://')) throw new Error('The portal sent no address.'); // only ever follow a secure link
        window.location.assign(url); // the page goes, so busy stays on
      } catch (error) {
        showSnackbar(BILLING.failure(codeOf(error)), 'error', error.reference);
        setBusy(false);
      }
    },
    [organizationId, showSnackbar]
  );
  return { open, busy };
}
