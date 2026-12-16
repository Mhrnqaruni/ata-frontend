// The organisation page's first row for its admins (Phase 1.53, design §3.11): the plan card, and beside it the seat meter. With
// payments off its buttons go to the plans page (Phase 1.67): See plans, and Use a voucher unless the plan is paid.
// Area: organizations

import { useNavigate } from 'react-router-dom';
import PlanCard from '../settings/PlanCard';
import { organisationCard, plansPathFor, portalFlowFor } from '../settings/planCard';
import usePortal from '../settings/usePortal';
import SeatMeter from './SeatMeter';
import './plan-cards.css';

/** `me` is the organisation's plan read; `counts` seats.js's counts (or null); `contact` the support link, or ''. */
export default function OrgPlanCards({ organization, me, counts, contact }) {
  const portal = usePortal({ organizationId: organization.id });
  const navigate = useNavigate();
  const onAction = (id) => (plansPathFor(id) ? navigate(plansPathFor(id)) : void portal.open(portalFlowFor(id)));
  return (
    <div className="mst-org-cards" data-mst="org-plan-cards">
      <PlanCard busy={portal.busy} card={organisationCard(me)} onAction={onAction} />
      {counts ? <SeatMeter contact={contact} counts={counts} /> : null}
    </div>
  );
}
