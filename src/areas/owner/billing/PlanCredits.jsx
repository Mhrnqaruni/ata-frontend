// Edit plan's Credits card while credits are on (design §3.3, SOT-9): the plan's amount, read-only, with a link to its
// field on Plan settings, and the unit limits kept in a closed fold because they do nothing while credits are on.
// Area: owner

import { Link } from 'react-router-dom';
import Fold from '../components/Fold';
import FormSection from './FormSection';
import { creditsLink } from './plansTable';
import './planPages.css';

export default function PlanCredits({ plan, amount, children }) {
  return (
    <FormSection title="Credits">
      <p className="owner-plan-credits">
        <strong>{amount || 'No amount set'}</strong>
        <Link className="owner-link" data-mst="owner-plan-credits-link" to={creditsLink(plan)}>
          Change it in Plan settings
        </Link>
      </p>
      <Fold title="Per-action limits and fair-use ceiling: used only while credits are off">{children}</Fold>
    </FormSection>
  );
}
