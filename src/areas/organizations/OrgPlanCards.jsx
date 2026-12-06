// The organisation page's first row for its admins (Phase 1.53, design §3.11): the plan card, and beside it the seat meter. With
// payments off no button shows; the owner changes plans and seats this phase, so a full organisation is told to talk to us.
// Area: organizations

import PlanCard from '../settings/PlanCard';
import { organisationCard, portalFlowFor } from '../settings/planCard';
import usePortal from '../settings/usePortal';
import SeatMeter from './SeatMeter';
import './plan-cards.css';

/** `me` is the organisation's plan read; `counts` seats.js's counts (or null); `contact` the support link, or ''. */
export default function OrgPlanCards({ organization, me, counts, contact }) {
  const portal = usePortal({ organizationId: organization.id });
  return (
    <div className="mst-org-cards" data-mst="org-plan-cards">
      <PlanCard busy={portal.busy} card={organisationCard(me)} onAction={(id) => void portal.open(portalFlowFor(id))} />
      {counts ? <SeatMeter contact={contact} counts={counts} /> : null}
    </div>
  );
}
