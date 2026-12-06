// The four columns Users and Organizations gain (design §3.12): Plan, Status, Ends and Usage. They read a plan block:
// the row itself on the spaces list, or `plan` on a user's row (null for a parent, who has no plan).
// Area: owner

import { Tooltip } from '@mui/material';
import PlanStatus from './PlanStatus';
import { ukDay, ukTime } from './ukTime';

const DASH = <span className="owner-dash">—</span>;
// From this share of the main allowance a number is flagged (the list's "Usage over 80%").
const WARN_FROM = 80;

// `planOf(row)` is the block with plan_name, status, ends_on, ends_at and usage_pct.
export function planColumns(planOf) {
  return [
    { key: 'plan', label: 'Plan', render: (row) => planOf(row)?.plan_name || DASH },
    { key: 'status', label: 'Status', render: (row) => <PlanStatus status={planOf(row)?.status} /> },
    {
      key: 'ends',
      label: 'Ends',
      render: (row) => {
        const plan = planOf(row);
        if (!plan?.ends_on) return DASH;
        return (
          <Tooltip title={plan.ends_at ? `${ukTime(plan.ends_at)} (UK time)` : ''}>
            <span>{ukDay(plan.ends_on)}</span>
          </Tooltip>
        );
      },
    },
    {
      key: 'usage',
      label: 'Usage',
      numeric: true,
      render: (row) => {
        const pct = planOf(row)?.usage_pct;
        if (pct === null || pct === undefined) return DASH;
        return <span className={pct >= WARN_FROM ? 'owner-warn-count' : undefined}>{pct}%</span>;
      },
    },
  ];
}
