// The Billing card on the organisation page, for its admins (Phase 1.53, design §3.11, §0): the payment method and receipts open Stripe's
// page, the contact, PO and VAT are edited here, Cancel plan asks first. Nothing for an unpaid plan; payments off, no buttons.
// Area: organizations

import { useState } from 'react';
import { Button } from '@mui/material';
import SettingRow from '../settings/SettingRow';
import usePortal from '../settings/usePortal';
import BillingFieldDialog from './BillingFieldDialog';
import { billingView } from './orgBilling';
import OrgCancelDialog from './OrgCancelDialog';
import { ORG_BILLING } from './planWords';
import './plan-cards.css';

/** `me` is the organisation's plan read; `organization` is { id, name }. */
export default function OrgBilling({ organization, me }) {
  const portal = usePortal({ organizationId: organization.id });
  const [editing, setEditing] = useState(null); // 'contact' | 'po' | 'vat'
  const [cancelling, setCancelling] = useState(false);
  const { rows, cancel } = billingView(me);
  if (!rows.length) return null;

  const button = (row) => {
    if (row.edit) {
      return (
        <Button data-mst={`edit-${row.id}`} onClick={() => setEditing(row.id)} size="small" variant="outlined">
          {ORG_BILLING.edit}
        </Button>
      );
    }
    if (row.flow === undefined) return null;
    return (
      <Button
        data-mst={`billing-${row.id}`}
        disabled={portal.busy}
        onClick={() => portal.open(row.flow)}
        size="small"
        variant="outlined"
      >
        {row.action}
      </Button>
    );
  };

  return (
    <section className="mst-org-section" data-mst="org-billing">
      <h2 className="mst-card-title">{ORG_BILLING.title}</h2>
      <div className="mst-g1 mst-rim mst-set-card mst-org-billing">
        {rows.map((row) => (
          <SettingRow action={button(row)} help={row.help} key={row.id} label={row.label}>
            {row.value}
          </SettingRow>
        ))}
        {cancel ? (
          <p className="mst-org-billing-cancel">
            <Button
              color="error"
              data-mst="cancel-plan"
              onClick={() => setCancelling(true)}
              size="small"
              variant="text"
            >
              {ORG_BILLING.cancelPlan}
            </Button>
          </p>
        ) : null}
      </div>
      {editing ? (
        <BillingFieldDialog
          billing={me.billing}
          field={editing}
          onClose={() => setEditing(null)}
          organization={organization}
        />
      ) : null}
      {cancelling ? (
        <OrgCancelDialog
          busy={portal.busy}
          onClose={() => setCancelling(false)}
          onContinue={() => portal.open('cancel')}
          plan={me.plan}
        />
      ) : null}
    </section>
  );
}
