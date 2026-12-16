// "Every plan includes" on the plans page (Phase 1.67, design §3.1 item 3): the website's six features as ticks, whose
// columns start where the cards' text starts, then one line on credits with a link to what things cost.
// Area: settings

import { Link as RouterLink } from 'react-router-dom';
import { Link } from '@mui/material';
import CheckRounded from '@mui/icons-material/CheckRounded';
import { INCLUDES } from './plansWords';

export default function PlanIncludes() {
  return (
    <section aria-labelledby="plans-includes" className="mst-g1 mst-rim mst-plans-includes" data-mst="plans-includes">
      <h2 className="mst-card-title" id="plans-includes">
        {INCLUDES.title}
      </h2>
      <ul className="mst-plans-ticks">
        {INCLUDES.items.map((item) => (
          <li key={item}>
            <CheckRounded aria-hidden="true" className="mst-plans-tick" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
      <p className="mst-plans-credits">
        {INCLUDES.credits}{' '}
        <Link component={RouterLink} data-mst="plans-costs" to="/settings/usage">
          {INCLUDES.costs}
        </Link>
      </p>
    </section>
  );
}
