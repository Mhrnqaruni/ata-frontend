// The rows that open Stripe's own pages for a paid plan (Phase 1.53, design §0, DA1, DA7 and #77): the card with Change
// card, the billing details with Edit, and receipts and invoices with Open. They show only once payments are on.
// Area: settings

import { Button } from '@mui/material';
import { BILLING } from './planWords';
import SettingRow from './SettingRow';
import './settings.css';

/** `card` is { brand, last4, exp } or null; `onOpen(flow)` opens Stripe's page, 'card' for the card update. */
export default function PortalRows({ card, onOpen, busy }) {
  const button = (label, flow, mst) => (
    <Button data-mst={mst} disabled={busy} onClick={() => onOpen(flow)} size="small" variant="outlined">
      {label}
    </Button>
  );
  return (
    <section className="mst-g1 mst-rim mst-set-card" data-mst="portal-rows">
      {card ? (
        <SettingRow action={button(BILLING.changeCard, 'card', 'change-card')} label={BILLING.card}>
          {BILLING.cardValue(card.brand, card.last4, card.exp)}
        </SettingRow>
      ) : null}
      <SettingRow action={button(BILLING.edit, null, 'edit-billing-details')} label={BILLING.details}>
        {BILLING.detailsValue}
      </SettingRow>
      <SettingRow action={button(BILLING.open, null, 'open-receipts')} label={BILLING.receipts}>
        {BILLING.receiptsValue}
      </SettingRow>
    </section>
  );
}
