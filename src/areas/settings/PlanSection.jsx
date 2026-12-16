// Settings → Plan and billing (Phase 1.53, design §3.4 with design §0): the plan card for the space the teacher is in, and
// for a paid plan the rows that open Stripe's pages. In an organisation's space it shows the teacher's seat instead.
// Area: settings

import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useSpace } from '../organizations/SpaceProvider';
import CancelDialog from './CancelDialog';
import PlanCard from './PlanCard';
import { personalCard, plansPathFor, portalFlowFor, seatCard } from './planCard';
import PortalRows from './PortalRows';
import { usePlanMe } from './queries';
import { LoadError, SectionLoading } from './SectionLoading';
import { USAGE } from './usageWords';
import usePortal from './usePortal';

export default function PlanSection() {
  const shell = useSpace();
  const navigate = useNavigate();
  const { me, query } = usePlanMe();
  const portal = usePortal();
  const [cancelling, setCancelling] = useState(false);
  if (!me) return query.error ? <LoadError query={query} words={USAGE.planLoadFailed} /> : <SectionLoading />;

  const organization = shell?.space?.id ? shell.organization : null; // the tab works in an organisation
  const card = organization
    ? seatCard(me, { organisation: organization.name, admin: organization.role === 'admin' })
    : personalCard(me);

  function onAction(id) {
    if (plansPathFor(id)) navigate(plansPathFor(id));
    else if (id === 'openOrg') navigate('/organisation');
    else if (id === 'cancel') setCancelling(true);
    else void portal.open(portalFlowFor(id));
  }

  // Card, billing details and receipts are Stripe's, so they show for a card-paid Personal plan once payments are on.
  const stripeRows = !organization && me.payments !== 'off' && me.plan.source === 'card';
  return (
    <div className="mst-set-stack" data-mst="settings-plan">
      <PlanCard busy={portal.busy} card={card} onAction={onAction} />
      {stripeRows ? <PortalRows busy={portal.busy} card={me.card} onOpen={portal.open} /> : null}
      {cancelling ? (
        <CancelDialog
          busy={portal.busy}
          contact={me.contact}
          onClose={() => setCancelling(false)}
          onContinue={() => portal.open('cancel')}
          plan={me.plan}
        />
      ) : null}
    </div>
  );
}
